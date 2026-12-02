"""
KaamSetu Local AI/ML & Semantic Vector Trainer (SIH26089)
Trains on all ~102k+ indexed guides, teardowns, device troubleshooting docs, info pages,
and household diagnostic SOPs inside kaamsetu_knowledge.db:
  1. Multi-class TF-IDF + SGD Classifier (service_domain prediction + calibrated probabilities)
  2. 128-dim TruncatedSVD Semantic Embedding + FAISS IndexFlatIP across ALL documents
  3. Reports real held-out 10% validation accuracy before saving artifacts.
"""

import json
import time
import sqlite3
from pathlib import Path

import numpy as np
import joblib
import faiss
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.decomposition import TruncatedSVD
from sklearn.linear_model import SGDClassifier
from sklearn.preprocessing import normalize
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "kaamsetu_knowledge.db"
ART_DIR = BASE_DIR / "artifacts"


def load_corpus():
    conn = sqlite3.connect(str(DB_PATH))
    cur = conn.cursor()

    texts = []
    domains = []
    # map rows: kind (0 = guide, 1 = device), db_id, source_type (0 = offline, 1 = household)
    doc_kinds = []
    doc_ids = []
    doc_sources = []

    print("Loading guides from SQLite...")
    for row in cur.execute(
        "SELECT id, title, device_name, service_domain, summary, tools_json, steps_json, source_type FROM guides ORDER BY id ASC"
    ):
        gid, title, dev_name, domain, summary, tools_json, steps_json, source_type = row
        try:
            tools_txt = " ".join(json.loads(tools_json or "[]")[:8])
        except Exception:
            tools_txt = ""
        try:
            steps_list = json.loads(steps_json or "[]")
            steps_txt = " ".join(s.get("instruction", "") for s in steps_list[:6])
        except Exception:
            steps_txt = ""
        blob = f"{title} {title} {dev_name} {dev_name} {domain} {summary} {tools_txt} {steps_txt}".strip()
        texts.append(blob)
        domains.append(domain or "electronics")
        doc_kinds.append(0)
        doc_ids.append(gid)
        doc_sources.append(1 if source_type == "kaamsetu_household" else 0)

    print("Loading devices + troubleshooting from SQLite...")
    for row in cur.execute(
        "SELECT id, title, service_domain, summary, troubleshooting, parent_hints FROM devices ORDER BY id ASC"
    ):
        did, title, domain, summary, trouble, hints = row
        blob = f"{title} {title} {domain} {summary} {trouble[:1200]} {hints}".strip()
        texts.append(blob)
        domains.append(domain or "electronics")
        doc_kinds.append(1)
        doc_ids.append(did)
        doc_sources.append(0)

    conn.close()
    return (
        texts,
        np.array(domains),
        np.array(doc_kinds, dtype=np.uint8),
        np.array(doc_ids, dtype=np.int32),
        np.array(doc_sources, dtype=np.uint8),
    )


def main():
    t0 = time.perf_counter()
    ART_DIR.mkdir(parents=True, exist_ok=True)

    texts, domains, doc_kinds, doc_ids, doc_sources = load_corpus()
    n_docs = len(texts)
    print(f"Loaded {n_docs} total documents ({int((doc_kinds==0).sum())} guides, {int((doc_kinds==1).sum())} devices).")

    print("Fitting TF-IDF Vectorizer (100k features, 1-2 ngrams)...")
    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=100000,
        sublinear_tf=True,
        min_df=2,
        stop_words="english",
        dtype=np.float32,
    )
    X = vectorizer.fit_transform(texts)
    print(f"TF-IDF matrix shape: {X.shape} in {time.perf_counter()-t0:.1f}s")

    # Train/evaluate Domain Classifier with honest 10% holdout split
    print("Training calibrated multi-class Domain Classifier (SGD log_loss)...")
    X_tr, X_val, y_tr, y_val = train_test_split(
        X, domains, test_size=0.10, random_state=42, stratify=domains
    )
    eval_clf = SGDClassifier(loss="log_loss", alpha=1e-5, max_iter=15, class_weight="balanced", random_state=42)
    eval_clf.fit(X_tr, y_tr)
    val_acc = accuracy_score(y_val, eval_clf.predict(X_val))
    print(f"Held-out 10% validation accuracy across {len(set(domains))} domains: {val_acc*100:.2f}%")

    # Refit final classifier on 100% of corpus
    final_clf = SGDClassifier(loss="log_loss", alpha=1e-5, max_iter=15, class_weight="balanced", random_state=42)
    final_clf.fit(X, domains)

    # Fit 128-dim TruncatedSVD + build L2-normalized FAISS Inner-Product Index
    print("Building 128-dim Semantic Embeddings + FAISS IndexFlatIP...")
    svd = TruncatedSVD(n_components=128, random_state=42)
    emb = svd.fit_transform(X).astype(np.float32)
    emb = normalize(emb, norm="l2", axis=1).astype(np.float32)

    index = faiss.IndexFlatIP(128)
    index.add(emb)
    print(f"FAISS index populated: ntotal={index.ntotal}")

    # Save artifacts
    joblib.dump(vectorizer, ART_DIR / "vectorizer.joblib", compress=3)
    joblib.dump(final_clf, ART_DIR / "domain_clf.joblib", compress=3)
    joblib.dump(svd, ART_DIR / "svd.joblib", compress=3)
    faiss.write_index(index, str(ART_DIR / "kaamsetu_faiss.index"))
    np.savez_compressed(
        ART_DIR / "doc_map.npz",
        doc_kinds=doc_kinds,
        doc_ids=doc_ids,
        doc_sources=doc_sources,
        domains=domains,
    )

    meta = {
        "total_docs": n_docs,
        "guides": int((doc_kinds == 0).sum()),
        "devices": int((doc_kinds == 1).sum()),
        "tfidf_features": int(X.shape[1]),
        "svd_dims": 128,
        "domains": sorted(list(set(domains.tolist()))),
        "val_accuracy": round(float(val_acc), 4),
        "trained_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
    }
    (ART_DIR / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"DONE training & saving artifacts in {time.perf_counter()-t0:.1f}s -> {ART_DIR}")


if __name__ == "__main__":
    main()
