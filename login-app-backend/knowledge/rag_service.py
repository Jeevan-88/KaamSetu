"""
KaamSetu Hybrid ML + FAISS Vector + SQLite FTS5 RAG Microservice (SIH26089)
Runs on http://127.0.0.1:5055 and is queried by Node conversationAgent / retrievalRepo.
Combines:
  - Trained SGDClassifier domain classification probabilities
  - 128-dim SVD + FAISS cosine similarity across all 103k guides & devices
  - SQLite FTS5 BM25 exact lexical ranking
  - Reciprocal Rank Fusion (RRF) reranking
  - Optional local Ollama (127.0.0.1:11434) inference when running
"""

import os
import re
import json
import time
import sqlite3
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

import numpy as np
import joblib
import faiss
from sklearn.preprocessing import normalize

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "kaamsetu_knowledge.db"
ART_DIR = BASE_DIR / "artifacts"
HOST = os.environ.get("RAG_ML_HOST", "127.0.0.1")
PORT = int(os.environ.get("RAG_ML_PORT", "5055"))

print("[KaamSetu ML RAG] Loading trained vectorizer, classifier, SVD, and FAISS index...")
t_boot = time.perf_counter()
VECTORIZER = joblib.load(ART_DIR / "vectorizer.joblib")
DOMAIN_CLF = joblib.load(ART_DIR / "domain_clf.joblib")
SVD_MODEL = joblib.load(ART_DIR / "svd.joblib")
FAISS_INDEX = faiss.read_index(str(ART_DIR / "kaamsetu_faiss.index"))
DOC_MAP = np.load(ART_DIR / "doc_map.npz", allow_pickle=True)
DOC_KINDS = DOC_MAP["doc_kinds"]
DOC_IDS = DOC_MAP["doc_ids"]
DOC_SOURCES = DOC_MAP["doc_sources"]
META = json.loads((ART_DIR / "meta.json").read_text(encoding="utf-8"))
print(f"[KaamSetu ML RAG] Loaded {FAISS_INDEX.ntotal} vectors in {time.perf_counter()-t_boot:.2f}s (val_acc={META.get('val_accuracy')}).")


def get_conn():
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def safe_json(val, default):
    try:
        return json.loads(val) if val else default
    except Exception:
        return default


def extract_fts_query(raw_text: str, op: str = "OR") -> str:
    tokens = re.findall(r"[a-z0-9]{2,}", (raw_text or "").lower())
    stops = {"the", "and", "for", "with", "not", "are", "you", "can", "this", "that", "how", "fix", "please", "working", "has", "issue", "problem", "water"}
    kept = []
    seen = set()
    for t in tokens:
        if (len(t) >= 3 or t.isdigit()) and t not in stops and t not in seen:
            seen.add(t)
            kept.append(f'"{t}"*')
        if len(kept) >= 8:
            break
    return f" {op} ".join(kept)


def hybrid_search(query: str, domain_hint: str = "", top_k: int = 8):
    clean_q = (query or "").strip()
    if not clean_q:
        return {"predictedDomain": domain_hint or "electronics", "domainConfidence": 0.0, "guides": [], "devices": []}

    # 1. Trained Classifier Domain Prediction
    X_q = VECTORIZER.transform([clean_q])
    probs = DOMAIN_CLF.predict_proba(X_q)[0]
    classes = DOMAIN_CLF.classes_
    best_idx = int(np.argmax(probs))
    clf_domain = str(classes[best_idx])
    clf_conf = float(probs[best_idx])
    target_domain = domain_hint or (clf_domain if clf_conf >= 0.35 else "")

    # 2. FAISS Semantic Vector Search across all ~103k documents
    q_emb = SVD_MODEL.transform(X_q).astype(np.float32)
    q_emb = normalize(q_emb, norm="l2", axis=1).astype(np.float32)
    scores, idxs = FAISS_INDEX.search(q_emb, 60)

    rrf_guides = {}
    rrf_devices = {}

    for rank, (f_idx, sim) in enumerate(zip(idxs[0], scores[0])):
        if f_idx < 0:
            continue
        kind = int(DOC_KINDS[f_idx])
        db_id = int(DOC_IDS[f_idx])
        src_bonus = 0.035 if int(DOC_SOURCES[f_idx]) == 1 else 0.0
        rrf_score = (1.0 / (45.0 + rank)) + float(sim) * 0.05 + src_bonus
        if kind == 0:
            rrf_guides[db_id] = rrf_guides.get(db_id, 0.0) + rrf_score
        else:
            rrf_devices[db_id] = rrf_devices.get(db_id, 0.0) + rrf_score

    # 3. SQLite FTS5 BM25 Exact Search (AND + OR fallback)
    conn = get_conn()
    try:
        cur = conn.cursor()
        strict_fts = extract_fts_query(clean_q, "AND")
        broad_fts = extract_fts_query(clean_q, "OR")

        seen_fts_g = []
        if strict_fts:
            for r in cur.execute(
                "SELECT f.record_id, g.service_domain, g.source_type FROM knowledge_fts f JOIN guides g ON g.id = f.record_id WHERE f.record_kind='guide' AND knowledge_fts MATCH ? ORDER BY bm25(knowledge_fts, 12.0, 6.0, 2.5) ASC LIMIT 35",
                (strict_fts,),
            ):
                seen_fts_g.append(r)
        if len(seen_fts_g) < 20 and broad_fts:
            existing = {r["record_id"] for r in seen_fts_g}
            for r in cur.execute(
                "SELECT f.record_id, g.service_domain, g.source_type FROM knowledge_fts f JOIN guides g ON g.id = f.record_id WHERE f.record_kind='guide' AND knowledge_fts MATCH ? ORDER BY bm25(knowledge_fts, 12.0, 6.0, 2.5) ASC LIMIT 35",
                (broad_fts,),
            ):
                if r["record_id"] not in existing:
                    seen_fts_g.append(r)

        for rank, r in enumerate(seen_fts_g):
            rid = int(r["record_id"])
            dom_bonus = 0.04 if (target_domain and r["service_domain"] == target_domain) else 0.0
            hh_bonus = 0.045 if r["source_type"] == "kaamsetu_household" else 0.0
            rrf_guides[rid] = rrf_guides.get(rid, 0.0) + (1.25 / (40.0 + rank)) + dom_bonus + hh_bonus

        if broad_fts:
            for rank, r in enumerate(
                cur.execute(
                    "SELECT f.record_id, d.service_domain FROM knowledge_fts f JOIN devices d ON d.id = f.record_id WHERE f.record_kind='device' AND knowledge_fts MATCH ? ORDER BY bm25(knowledge_fts, 10.0, 5.0, 2.0) ASC LIMIT 15",
                    (broad_fts,),
                )
            ):
                rid = int(r["record_id"])
                dom_bonus = 0.03 if (target_domain and r["service_domain"] == target_domain) else 0.0
                rrf_devices[rid] = rrf_devices.get(rid, 0.0) + (1.1 / (40.0 + rank)) + dom_bonus

        cand_g_ids = [gid for gid, _ in sorted(rrf_guides.items(), key=lambda x: -x[1])[:24]]
        top_d_ids = [did for did, _ in sorted(rrf_devices.items(), key=lambda x: -x[1])[:5]]

        q_stems = {t[:4] if len(t) > 4 else t for t in re.findall(r"[a-z0-9]{3,}", clean_q.lower()) if t not in {"with", "from", "that", "this", "what", "when", "your", "sink", "kitchen"}}

        guides_out = []
        if cand_g_ids:
            ph = ",".join("?" for _ in cand_g_ids)
            rows_map = {
                row["id"]: row
                for row in cur.execute(f"SELECT * FROM guides WHERE id IN ({ph})", cand_g_ids)
            }
            reranked = []
            for gid in cand_g_ids:
                row = rows_map.get(gid)
                if not row:
                    continue
                t_low = (row["title"] or "").lower()
                title_overlap = sum(1 for st in q_stems if st in t_low)
                dom_boost = 0.05 if (target_domain and row["service_domain"] == target_domain) else 0.0
                final_score = rrf_guides[gid] + (0.04 * title_overlap) + dom_boost
                reranked.append((final_score, row))
            reranked.sort(key=lambda x: -x[0])

            for final_score, row in reranked[:top_k]:
                guides_out.append({
                    "id": row["id"],
                    "slug": row["slug"],
                    "ifixitId": row["ifixit_id"],
                    "title": row["title"],
                    "deviceName": row["device_name"],
                    "serviceDomain": row["service_domain"],
                    "guideType": row["guide_type"],
                    "difficulty": row["difficulty"],
                    "riskLevel": row["risk_level"],
                    "summary": row["summary"],
                    "tools": safe_json(row["tools_json"], []),
                    "parts": safe_json(row["parts_json"], []),
                    "steps": safe_json(row["steps_json"], []),
                    "localMediaRef": row["local_media_ref"],
                    "sourceType": row["source_type"],
                    "hybridScore": round(final_score, 5),
                })

        devices_out = []
        if top_d_ids:
            ph = ",".join("?" for _ in top_d_ids)
            d_map = {
                row["id"]: row
                for row in cur.execute(f"SELECT * FROM devices WHERE id IN ({ph})", top_d_ids)
            }
            for did in top_d_ids:
                row = d_map.get(did)
                if not row:
                    continue
                devices_out.append({
                    "id": row["id"],
                    "slug": row["slug"],
                    "title": row["title"],
                    "serviceDomain": row["service_domain"],
                    "parentHints": row["parent_hints"],
                    "summary": row["summary"],
                    "troubleshooting": row["troubleshooting"],
                    "subdevices": safe_json(row["subdevices_json"], []),
                    "linkedGuides": safe_json(row["linked_guide_slugs_json"], []),
                    "hybridScore": round(rrf_devices[did], 5),
                })

        return {
            "predictedDomain": clf_domain,
            "domainConfidence": round(clf_conf, 4),
            "topDomains": [
                {"domain": str(classes[i]), "prob": round(float(probs[i]), 3)}
                for i in np.argsort(-probs)[:3]
            ],
            "guides": guides_out,
            "devices": devices_out,
        }
    finally:
        conn.close()


class RagHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def _send_json(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            self._send_json(200, {
                "ready": True,
                "faissVectors": FAISS_INDEX.ntotal,
                "valAccuracy": META.get("val_accuracy"),
                "domains": META.get("domains", []),
            })
            return
        self._send_json(404, {"error": "Not found"})

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            data = json.loads(raw.decode("utf-8"))
        except Exception:
            self._send_json(400, {"error": "Invalid JSON"})
            return

        if self.path == "/search":
            q = data.get("query", "")
            dom = data.get("domainHint", "")
            top_k = int(data.get("topK", 8))
            t_q = time.perf_counter()
            res = hybrid_search(q, dom, top_k)
            res["latencyMs"] = round((time.perf_counter() - t_q) * 1000.0, 2)
            self._send_json(200, res)
            return

        self._send_json(404, {"error": "Not found"})


if __name__ == "__main__":
    srv = ThreadingHTTPServer((HOST, PORT), RagHandler)
    print(f"[KaamSetu ML RAG] Listening on http://{HOST}:{PORT} (threads enabled)")
    srv.serve_forever()
