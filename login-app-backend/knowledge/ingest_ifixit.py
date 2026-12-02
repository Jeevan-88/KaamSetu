"""
KaamSetu Offline RAG Ingestion Pipeline (SIH26089)
Parses all offline iFixit Device (~44k), Guide (~56k), and Teardown (~1.8k) pages
from E:\\kiwix-desktop\\extracted_ifixit using parallel multiprocessing, strips promos/ads/store fluff,
adds KaamSetu Household & Rural Cooperative SOPs, and builds a normalized SQLite + FTS5 (BM25 + Porter)
RAG database at login-app-backend/knowledge/kaamsetu_knowledge.db.
"""

import os
import re
import json
import time
import sqlite3
import multiprocessing as mp
from pathlib import Path
from urllib.parse import unquote
from lxml import html as lxml_html

ROOT_IFIXIT = Path(r"E:\kiwix-desktop\extracted_ifixit")
DB_PATH = Path(__file__).resolve().parent / "kaamsetu_knowledge.db"

SKIP_PATH_TOKENS = ("promotions/", "/user/", "teardown_bingo", "unavailable_offline")

HIGH_RISK_WORDS = (
    "switchboard", "mains", "high voltage", "microwave capacitor", "crt anode",
    "gas leak", "lpg", "natural gas", "propane", "refrigerant", "freon",
    "compressor line", "live wire", "breaker panel", "mcb", "short circuit",
    "asbestos", "airbag", "brake line", "fuel tank", "live ac line"
)

MEDIUM_RISK_WORDS = (
    "li-ion", "lithium", "swollen battery", "pry", "heat gun", "soldering",
    "pcb", "display assembly", "submersible pump", "water heater", "geyser",
    "thermostat", "bearing", "motor winding"
)


def clean_ws(text: str) -> str:
    if not text:
        return ""
    return " ".join(text.split())

def domain_safety_hint(domain: str, instruction_lower: str) -> str:
    if any(w in instruction_lower for w in ("battery", "prying", "puncture", "adhesive")):
        return "Avoid metal prying near lithium battery cells; keep plastic spudger and isopropyl handy."
    if any(w in instruction_lower for w in ("power", "unplug", "disconnect", "switch off", "breaker")):
        return "Verify mains plug, MCB, or internal battery connector is disconnected first."
    mapping = {
        "plumbing": "Keep the nearest shutoff angle valve closed and keep a cloth/bucket underneath joints.",
        "electrical": "Confirm the circuit MCB is switched OFF and wear dry insulated footwear.",
        "appliance": "Unplug the appliance from the wall socket and wait for moving/hot parts to settle.",
        "mobile": "Power the handset off first and discharge battery below 25% before opening.",
        "computer": "Power down completely, unplug AC adapter, and ground yourself against static.",
        "automotive": "Keep ignition off, parking brake/center stand locked, and wait for hot exhausts to cool.",
        "carpentry": "Support heavy doors/woodwork steadily before loosening fasteners.",
        "agriculture": "Switch OFF the starter panel cleanly and confirm motor shaft is stationary.",
    }
    return mapping.get(domain, "Take your time and track screws cleanly before reassembly.")


def summarize_text(text: str, max_len: int = 340) -> str:
    txt = clean_ws(text)
    if len(txt) <= max_len:
        return txt
    cut = txt[:max_len].rsplit(" ", 1)[0]
    return cut.rstrip(",;:") + "..."


def infer_service_domain(title: str, rel_path: str = "", summary: str = "") -> str:
    hay = f"{title} {rel_path} {summary}".lower()
    if any(k in hay for k in ("plumb", "faucet", "sink", "toilet", "pipe", "shower", "drain", "tap", "bidet", "water heater", "valve")):
        return "plumbing"
    if any(k in hay for k in ("air conditioner", "hvac", "refrigerator", "fridge", "freezer", "washing machine", "washer", "dryer", "dishwasher", "microwave", "oven", "toaster", "blender", "vacuum", "appliance")):
        return "appliance"
    if any(k in hay for k in ("circuit breaker", "switchboard", "electrical", "outlet", "wiring", "voltage", "generator", "inverter", "ups", "solar")):
        return "electrical"
    if any(k in hay for k in ("iphone", "android", "samsung galaxy", "pixel", "oneplus", "xiaomi", "redmi", "realme", "oppo", "vivo", "iqoo", "nokia", "motorola", "smartphone", "phone", "tablet", "ipad")):
        return "mobile"
    if any(k in hay for k in ("macbook", "imac", "laptop", "thinkpad", "chromebook", "pc", "motherboard", "gpu", "cpu", "ssd", "keyboard", "monitor", "printer", "router")):
        return "computer"
    if any(k in hay for k in ("car", "truck", "ford", "toyota", "honda", "chevrolet", "hyundai", "suzuki", "motorcycle", "bicycle", "scooter", "engine", "alternator", "headlight")):
        return "automotive"
    if any(k in hay for k in ("camera", "nikon", "canon", "sony", "gopro", "lens", "dslr", "drone")):
        return "camera"
    if any(k in hay for k in ("playstation", "xbox", "nintendo", "switch", "steam deck", "game console", "controller")):
        return "console"
    if any(k in hay for k in ("wooden", "door", "hinge", "furniture", "cabinet", "shelf", "chair", "carpentry", "sewing", "apparel")):
        return "carpentry"
    if any(k in hay for k in ("pump", "irrigation", "tractor", "sprayer", "farm")):
        return "agriculture"
    return "electronics"


def infer_risk_level(title: str, summary: str, tools: list, steps: list) -> str:
    blob = " ".join([title, summary] + tools + [s.get("instruction", "") for s in steps[:5]]).lower()
    if any(w in blob for w in HIGH_RISK_WORDS):
        return "high"
    if any(w in blob for w in MEDIUM_RISK_WORDS):
        return "medium"
    return "low"


def infer_device_from_guide_title(title: str, rel: str) -> str:
    # Usually Guide/<Guide+Title>/<Id> or Device prefix in title
    clean = re.sub(r"\b(Battery Replacement|Screen Replacement|Display Replacement|Teardown|Disassembly|Replacement|Repair|Troubleshooting|How to Fix|How to Replace)\b.*", "", title, flags=re.I)
    clean = clean.strip(" -:|()")
    if 2 <= len(clean) <= 70:
        return clean
    parts = rel.split("/")
    if len(parts) >= 2:
        return unquote(parts[1]).replace("+", " ").strip()[:70]
    return ""


def parse_single_file(args):
    try:
        return _parse_single_file_impl(args)
    except Exception:
        return None


def _parse_single_file_impl(args):
    root_str, full_path_str = args
    root = Path(root_str)
    path = Path(full_path_str)
    rel = str(path.relative_to(root)).replace("\\", "/")
    rel_lower = rel.lower()

    if any(tok in rel_lower for tok in SKIP_PATH_TOKENS):
        return None

    try:
        raw = path.read_bytes()
    except OSError:
        return None

    if len(raw) < 250 or b"<html" not in raw[:800].lower():
        return None

    try:
        doc = lxml_html.fromstring(raw)
    except Exception:
        return None

    top_dir = rel.split("/", 1)[0].lower()

    # Strip store promos, ads, scripts, navs
    for bad in doc.xpath("//script | //style | //nav | //footer | //*[contains(@class,'promo') or contains(@class,'ad-') or contains(@class,'advertisement') or contains(@class,'cart-product')]"):
        parent = bad.getparent()
        if parent is not None:
            parent.remove(bad)

    h1_els = doc.xpath("//h1")
    title = clean_ws(h1_els[0].text_content()) if h1_els else ""
    if not title:
        t_els = doc.xpath("//title")
        title = clean_ws(t_els[0].text_content()) if t_els else ""
    if not title or len(title) < 2:
        return None

    if top_dir == "device":
        banner = ""
        b_els = doc.xpath("//*[contains(@class,'banner-summary')]")
        if b_els:
            banner = clean_ws(b_els[0].text_content())
            if banner.lower().startswith(title.lower()):
                banner = banner[len(title):].strip(" :-")
        if not banner:
            p_els = doc.xpath("//p")
            for p_el in p_els[:4]:
                pt = clean_ws(p_el.text_content())
                if len(pt.split()) >= 6:
                    banner = pt
                    break

        # Extract FULL wikiRenderedText (Background, Identification, Parts Terms, Common Faults, Troubleshooting)
        wiki_parts = []
        for w_el in doc.xpath("//div[contains(@class,'wikiRenderedText')]"):
            wt = clean_ws(w_el.text_content())
            if wt:
                wiki_parts.append(wt)
        for t_head in doc.xpath("//h2[contains(@id,'Troubleshooting') or contains(text(),'Troubleshooting')] | //h3[contains(@id,'Troubleshooting')]"):
            sibs = t_head.xpath("following-sibling::*[self::p or self::ul or self::div or self::h3][position()<=10]")
            for sb in sibs:
                stxt = clean_ws(sb.text_content())
                if stxt:
                    wiki_parts.append(stxt)
        troubleshooting = summarize_text(" ".join(wiki_parts), 3500)

        subdevices = []
        seen_sub = set()
        for a in doc.xpath("//a[contains(@href,'Device/')]"):
            txt = clean_ws(a.text_content())
            if txt and txt.lower() != title.lower() and txt not in seen_sub and len(txt) < 80:
                seen_sub.add(txt)
                subdevices.append(txt)
                if len(subdevices) >= 32:
                    break

        linked_guides = []
        seen_g = set()
        for a in doc.xpath("//a[contains(@href,'Guide/')]"):
            href = a.get("href") or ""
            m = re.search(r"/(\d+)$", href)
            raw_txt = a.text_content() or ""
            first_line = next((ln.strip() for ln in raw_txt.splitlines() if ln.strip()), "")
            g_title = clean_ws(first_line)[:110]
            if m and m.group(1) not in seen_g:
                seen_g.add(m.group(1))
                linked_guides.append({"id": m.group(1), "title": g_title})
                if len(linked_guides) >= 40:
                    break

        domain = infer_service_domain(title, rel, banner)
        return (
            "device",
            {
                "slug": rel,
                "title": title[:160],
                "service_domain": domain,
                "parent_hints": ", ".join(subdevices[:8]),
                "summary": summarize_text(banner, 420),
                "troubleshooting": troubleshooting,
                "subdevices_json": json.dumps(subdevices, ensure_ascii=False),
                "linked_guide_slugs_json": json.dumps(linked_guides, ensure_ascii=False),
            },
        )

    # Guide, Teardown, Info, or Tools page
    guide_type = "teardown" if top_dir == "teardown" else ("info" if top_dir in ("info", "tools") else "repair")
    m_id = re.search(r"/(\d+)$", rel)
    ifixit_id = m_id.group(1) if m_id else ""

    diff = "Moderate"
    diff_els = doc.xpath("//*[contains(@class,'difficulty')]")
    if diff_els:
        d_txt = clean_ws(diff_els[0].text_content()).replace("Difficulty", "").strip()
        if d_txt:
            diff = d_txt[:40]

    intro_parts = []
    for intro_el in doc.xpath("//*[contains(@class,'introduction')]"):
        intro_txt = clean_ws(intro_el.text_content())
        if intro_txt.lower().startswith("introduction"):
            intro_txt = intro_txt[len("introduction"):].strip()
        if intro_txt:
            intro_parts.append(intro_txt)
    for gn in doc.xpath("//*[contains(@id,'GUIDE_NOTES') or contains(@class,'guide-notes') or contains(@class,'prerequisites')]/following-sibling::*[self::p or self::ul][position()<=3]"):
        gt = clean_ws(gn.text_content())
        if gt:
            intro_parts.append(gt)
    if top_dir in ("info", "tools") and not intro_parts:
        for p_el in doc.xpath("//div[contains(@class,'wikiRenderedText')] | //article | //main | //div[@id='content']//p"):
            pt = clean_ws(p_el.text_content())
            if len(pt.split()) >= 8:
                intro_parts.append(pt)
                if len(" ".join(intro_parts)) > 800:
                    break
    intro = summarize_text(" ".join(intro_parts), 950)

    tools = []
    seen_tools = set()
    for t in doc.xpath("//div[contains(@class,'item-list-tools')]//li"):
        val = clean_ws(t.text_content())
        if val and val not in seen_tools and len(val) < 85:
            seen_tools.add(val)
            tools.append(val)
            if len(tools) >= 16:
                break

    parts = []
    seen_parts = set()
    for pt in doc.xpath("//div[contains(@class,'item-list-parts')]//li"):
        val = clean_ws(pt.text_content())
        if val and val not in seen_parts and len(val) < 85:
            seen_parts.add(val)
            parts.append(val)
            if len(parts) >= 16:
                break

    domain = infer_service_domain(title, rel, intro)

    steps = []
    for idx, st in enumerate(doc.xpath("//li[contains(@class,'step')]"), start=1):
        lines = []
        seen_ln = set()
        # Select direct bullet items cleanly without matching nested <p> duplicates
        for x in st.xpath(".//ul[contains(@class,'step-lines')]/li"):
            t = clean_ws(x.text_content())
            if t and t.lower() not in seen_ln:
                seen_ln.add(t.lower())
                lines.append(t)
        if not lines:
            for x in st.xpath(".//*[contains(@class,'step-lines')]//p"):
                t = clean_ws(x.text_content())
                if t and t.lower() not in seen_ln:
                    seen_ln.add(t.lower())
                    lines.append(t)
        if not lines:
            raw_st = clean_ws(st.text_content())
            if raw_st:
                lines = [raw_st[:500]]
        instruction = summarize_text(" ".join(lines), 680)
        if not instruction:
            continue

        note_els = st.xpath(".//*[contains(@class,'warning') or contains(@class,'caution') or contains(@class,'step-note')]")
        explicit_note = summarize_text(" ".join(clean_ws(n.text_content()) for n in note_els), 200) if note_els else ""
        safety_hint = explicit_note or domain_safety_hint(domain, instruction.lower())
        steps.append({
            "stepNo": idx,
            "instruction": instruction,
            "safetyHint": safety_hint,
        })
        if len(steps) >= 60:
            break

    if not steps and not intro:
        return None

    # Local offline image reference (skip affiliate cart-products)
    local_img = ""
    for src in doc.xpath("//li[contains(@class,'step')]//img/@src | //*[contains(@class,'guide-main')]//img/@src"):
        if "guide-images.cdn.ifixit.com" in src and "cart-products" not in src:
            cleaned_src = src.replace("../../", "").replace("../", "")
            local_img = cleaned_src[:240]
            break

    device_name = infer_device_from_guide_title(title, rel)
    risk_level = infer_risk_level(title, intro, tools, steps)

    return (
        "guide",
        {
            "slug": rel,
            "ifixit_id": ifixit_id,
            "title": title[:180],
            "device_name": device_name[:120],
            "service_domain": domain,
            "guide_type": guide_type,
            "difficulty": diff,
            "risk_level": risk_level,
            "summary": intro,
            "tools_json": json.dumps(tools, ensure_ascii=False),
            "parts_json": json.dumps(parts, ensure_ascii=False),
            "steps_json": json.dumps(steps, ensure_ascii=False),
            "local_media_ref": local_img,
            "source_type": "ifixit_offline",
        },
    )


HOUSEHOLD_SEED_GUIDES = [
    {
        "slug": "kaamsetu/household/kitchen-sink-p-trap-leak",
        "ifixit_id": "KS-PLUMB-01",
        "title": "Kitchen Sink P-Trap Water Leakage & Slip-Nut Seal Fix",
        "device_name": "Kitchen Sink & P-Trap Pipe",
        "service_domain": "plumbing",
        "guide_type": "household_sop",
        "difficulty": "Easy",
        "risk_level": "low",
        "summary": "Safe household DIY procedure to stop under-sink dripping by clearing debris and reseating the P-trap compression washer.",
        "tools": ["Bucket & Dry Rag", "Adjustable Slip-Joint Pliers", "Old Toothbrush"],
        "parts": ["1.5-inch Rubber Washer Gasket", "PTFE Teflon Tape (if threaded metal)"],
        "steps": [
            {"stepNo": 1, "instruction": "Turn off both hot and cold angle valves beneath the sink and place a shallow bucket directly under the U-bend P-trap.", "safetyHint": "Keep electrical sockets beneath modular sinks dry before loosening joints."},
            {"stepNo": 2, "instruction": "Unscrew both plastic slip nuts counter-clockwise by hand and lower the curved P-trap trap section over the bucket.", "safetyHint": "Do not force frozen metal fittings without cloth padding."},
            {"stepNo": 3, "instruction": "Clean hair/grease sludge from the beveled rubber washers and flange seat, inspect for cracks, and re-seat washers bevel-side facing the nut.", "safetyHint": "Replace stiff or cracked rubber washers before tightening."},
            {"stepNo": 4, "instruction": "Hand-tighten slip nuts firmly, add a mild quarter-turn with pliers if needed, and run tap water for 60 seconds while inspecting dry tissue around joints.", "safetyHint": "If pinhole rust or cracked pipe wall persists, escalate to a licensed plumber."},
        ],
        "local_media_ref": "/guides/plumbing.svg",
    },
    {
        "slug": "kaamsetu/household/split-ac-airflow-filter-wash",
        "ifixit_id": "KS-AC-01",
        "title": "Split AC Indoor Dust Filter & Drain Tray Preventive Cleaning",
        "device_name": "Split Air Conditioner Indoor Unit",
        "service_domain": "appliance",
        "guide_type": "household_sop",
        "difficulty": "Easy",
        "risk_level": "low",
        "summary": "Improves cooling airflow and eliminates indoor dripping caused by clogged dust mesh filters.",
        "tools": ["Soft Microfiber Cloth", "Running Water Spray", "Stable Step Stool"],
        "parts": ["Mesh Filter Cleaning Only (no refrigerant handling)"],
        "steps": [
            {"stepNo": 1, "instruction": "Switch OFF the AC via remote AND turn off the wall MCB isolator switch.", "safetyHint": "Never open indoor louvers while blower power is live."},
            {"stepNo": 2, "instruction": "Lift the front intake panel gently from both side tabs until it latches open and slide out the two nylon mesh filters.", "safetyHint": "Support yourself firmly on a stable stool."},
            {"stepNo": 3, "instruction": "Rinse both mesh filters under lukewarm running water from clean side to dusty side, shake dry, and shade-dry completely for 20 minutes.", "safetyHint": "Never bend aluminum evaporator fins with hard brushes."},
            {"stepNo": 4, "instruction": "Reinsert dry filters into guide rails, snap panel shut, restore MCB power, and run Cooling Mode at 24C for 5 minutes to test airflow.", "safetyHint": "If frost forms on coils or outdoor compressor fails to spin, stop and book an AC technician."},
        ],
        "local_media_ref": "/guides/ac.svg",
    },
    {
        "slug": "kaamsetu/household/refrigerator-not-cooling-basic-check",
        "ifixit_id": "KS-FRIDGE-01",
        "title": "Refrigerator Weak Cooling — Door Gasket & Condenser Coil Cleaning",
        "device_name": "Single/Double Door Refrigerator",
        "service_domain": "appliance",
        "guide_type": "household_sop",
        "difficulty": "Easy",
        "risk_level": "low",
        "summary": "Restores cabinet cooling when warm air leaks past dirty door seals or dust chokes rear/bottom condenser coils.",
        "tools": ["Vacuum Brush / Soft Paint Brush", "Warm Soapy Cloth", "Paper Strip (Gasket Test)"],
        "parts": ["None unless magnetic door gasket is torn"],
        "steps": [
            {"stepNo": 1, "instruction": "Unplug the refrigerator from the wall socket and check that thermostat dial was not accidentally turned to 0 or Monsoon low setting.", "safetyHint": "Unplug mains plug before reaching behind the appliance."},
            {"stepNo": 2, "instruction": "Wipe the magnetic rubber door gasket with warm soapy water and test grip using a currency note or paper strip around all four sides.", "safetyHint": "Clean mold/food stickiness so the magnet seals flush."},
            {"stepNo": 3, "instruction": "Brush thick lint and kitchen grease dust off rear or lower condenser grille coils carefully without bending copper tubing.", "safetyHint": "Never puncture or crimp copper refrigerant pipes."},
            {"stepNo": 4, "instruction": "Leave 4 inches of rear wall clearance, plug back in, and monitor cooling after 2 hours.", "safetyHint": "If compressor clicks repeatedly without cooling or you smell chemical gas, cut power and appoint an appliance technician."},
        ],
        "local_media_ref": "/guides/ac.svg",
    },
    {
        "slug": "kaamsetu/household/switchboard-sparking-safety-gate",
        "ifixit_id": "KS-ELEC-HIGH-01",
        "title": "Electrical Switchboard Sparking / Burning Smell — Emergency Lockout",
        "device_name": "Mains Wall Switchboard & MCB Distribution",
        "service_domain": "electrical",
        "guide_type": "household_sop",
        "difficulty": "High Risk (Technician Only)",
        "risk_level": "high",
        "summary": "Live 230V mains arc-faults and burning insulation pose fire and electrocution hazards; DIY opening is strictly blocked.",
        "tools": ["Dry Wooden/Rubber Stick (emergency isolator only)"],
        "parts": ["Certified Electrician Inspection Required"],
        "steps": [
            {"stepNo": 1, "instruction": "DO NOT touch the sparking socket or remove faceplate screws. Switch OFF the main house MCB / RCCB breaker wearing dry footwear.", "safetyHint": "Keep hands completely dry; never throw water on electrical panels."},
            {"stepNo": 2, "instruction": "Keep family members away and dispatch a certified KaamSetu Cooperative Electrician immediately.", "safetyHint": "Requires insulated torque screwdriver, clamp meter, and proper lug replacement."},
        ],
        "local_media_ref": "/guides/pump.svg",
    },
    {
        "slug": "kaamsetu/household/gas-stove-lpg-leak-safety-gate",
        "ifixit_id": "KS-GAS-HIGH-01",
        "title": "LPG Regulator / Kitchen Gas Leak — Emergency Ventilation & Technician",
        "device_name": "LPG Cylinder Regulator & Gas Stove",
        "service_domain": "plumbing",
        "guide_type": "household_sop",
        "difficulty": "High Risk (Technician Only)",
        "risk_level": "high",
        "summary": "Pressurized LPG leaks carry extreme flash-fire risk. Immediate shutoff + ventilation and certified gas technician inspection required.",
        "tools": ["None — DO NOT operate electrical switches"],
        "parts": ["Certified Suraksha Hose / Regulator Check"],
        "steps": [
            {"stepNo": 1, "instruction": "Turn the cylinder regulator knob clockwise to OFF, extinguish all flames, and open doors/windows wide. DO NOT flip light switches or exhaust fans.", "safetyHint": "Sparks from wall switches can ignite pooled LPG near floor level."},
            {"stepNo": 2, "instruction": "Book an emergency Cooperative Gas & Appliance Technician with full context.", "safetyHint": "Never test leaks with a lighter or match."},
        ],
        "local_media_ref": "/guides/plumbing.svg",
    },
    {
        "slug": "kaamsetu/household/wooden-door-hinge-alignment",
        "ifixit_id": "KS-CARP-01",
        "title": "Creaking or Dragging Wooden Door Hinge Alignment",
        "device_name": "Wooden Door & Butt Hinges",
        "service_domain": "carpentry",
        "guide_type": "household_sop",
        "difficulty": "Easy",
        "risk_level": "low",
        "summary": "Eliminates floor scraping and noisy hinges using toothpicks/wood shims and dry silicone or sewing machine oil.",
        "tools": ["Phillips #2 Screwdriver", "Wooden Toothpicks & Wood Glue", "Silicone / Machine Oil"],
        "parts": ["30mm Wood Screws (if stripped)"],
        "steps": [
            {"stepNo": 1, "instruction": "Prop the bottom edge of the open door on a towel or wedge so weight does not pull on upper hinges.", "safetyHint": "Support heavy flush doors evenly before loosening hinge screws."},
            {"stepNo": 2, "instruction": "Check top hinge screws on the frame jamb; if screws spin loosely, insert 2 wood-glued toothpicks into the hole, snap flush, and drive screw snug.", "safetyHint": "Do not over-torque screws into softwood frames."},
            {"stepNo": 3, "instruction": "Apply 2 drops of light machine oil onto the hinge knuckles and swing gently to silence creaking.", "safetyHint": "Wipe excess oil clean so dust does not clump."},
        ],
        "local_media_ref": "/guides/carpentry.svg",
    },
    {
        "slug": "kaamsetu/household/rural-monoblock-pump-airlock-priming",
        "ifixit_id": "KS-AGRI-01",
        "title": "Rural Monoblock / Domestic Water Pump Dry-Run & Airlock Priming",
        "device_name": "Monoblock Domestic / Farm Water Pump",
        "service_domain": "agriculture",
        "guide_type": "household_sop",
        "difficulty": "Easy",
        "risk_level": "low",
        "summary": "Clears air pockets from suction casing when a surface water pump spins normally but fails to lift water.",
        "tools": ["14mm Spanner", "Bucket of Clean Water", "PTFE Thread Tape"],
        "parts": ["Suction Foot Valve Washers (if priming water drains immediately)"],
        "steps": [
            {"stepNo": 1, "instruction": "Turn OFF main starter switch and confirm motor shaft is stationary.", "safetyHint": "Never touch terminal box or priming plug while pump starter is powered."},
            {"stepNo": 2, "instruction": "Open the top brass priming plug on the impeller casing with a spanner and slowly pour clean water until overflow shows no air bubbles.", "safetyHint": "If poured water drops rapidly down suction pipe, bottom foot-valve is leaking and needs a fixer."},
            {"stepNo": 3, "instruction": "Wrap fresh PTFE tape around priming plug threads, tighten snug, stand clear, and test pump flow for 30 seconds.", "safetyHint": "If motor hums without spinning or trips MCB, stop immediately — capacitor or winding requires an electrician."},
        ],
        "local_media_ref": "/guides/pump.svg",
    },
    {
        "slug": "kaamsetu/mobile/android-smartphone-triage-iqoo-vivo-xiaomi",
        "ifixit_id": "KS-MOB-ANDROID-01",
        "title": "Modern Android Smartphone (2024-2025 / iQOO / Vivo / Xiaomi / Nothing / Samsung / OnePlus) Power, Charging & Battery Triage",
        "device_name": "Modern Android Smartphone (iQOO Neo 9 Pro / Galaxy S25 / Nothing / OnePlus / Realme)",
        "service_domain": "mobile",
        "guide_type": "household_sop",
        "difficulty": "Moderate",
        "risk_level": "medium",
        "summary": "Diagnostic triage for modern Android devices: slow charging/USB-C lint block, black display forced restart, thermal drain, and swollen-battery escalation.",
        "tools": ["Wooden Toothpick (USB-C lint only)", "Original PD / SuperVOOC / FlashCharge Cable", "Soft Cloth"],
        "parts": ["Battery / USB-C Sub-board (if hardware failure confirmed)"],
        "steps": [
            {"stepNo": 1, "instruction": "Inspect the USB-C charging port under a flashlight and gently clear packed lint around the center tongue using a wooden or plastic toothpick (never metal pins).", "safetyHint": "Metal needles can short USB-C pins and damage the charging PMIC."},
            {"stepNo": 2, "instruction": "If the screen is black while calls/haptics still vibrate, hold Volume Down + Power together for 12-15 seconds to trigger a hardware forced reboot.", "safetyHint": "Let the phone cool 15 minutes first if back glass feels hot or swollen."},
            {"stepNo": 3, "instruction": "Test charging with a known-good cable/adapter for 20 minutes and check whether battery icon appears.", "safetyHint": "If the back cover is bulging/swollen or water entered, stop charging and book a mobile technician."},
        ],
        "local_media_ref": "/guides/pump.svg",
    },
    {
        "slug": "kaamsetu/household/kitchen-sink-drain-clog-clear",
        "ifixit_id": "KS-PLUMB-02",
        "title": "Kitchen Sink Drain Clog & Standing Water Backflow Clearing",
        "device_name": "Kitchen Sink Drain & Trap Assembly",
        "service_domain": "plumbing",
        "guide_type": "household_sop",
        "difficulty": "Easy",
        "risk_level": "low",
        "summary": "Clears grease, food residue, and hair clogs inside sink strainers and P-traps safely without harsh acid drain cleaners.",
        "tools": ["Rubber Cup Plunger", "Bucket & Dry Rag", "Hot Water (non-boiling for PVC)"],
        "parts": ["Sink Strainer Mesh (optional)"],
        "steps": [
            {"stepNo": 1, "instruction": "Scoop standing water out of the sink basin, seal the overflow hole with a wet cloth, and plunge vigorously 10-15 strokes.", "safetyHint": "Never pour acid drain opener before plunging or opening traps (splash burn risk)."},
            {"stepNo": 2, "instruction": "Flush with warm dish-soap water for 2 minutes; if still slow, place a bucket below the U-bend P-trap and clear trapped solid sludge by hand.", "safetyHint": "Keep electrical sockets under modular sinks dry before loosening slip nuts."},
        ],
        "local_media_ref": "/guides/plumbing.svg",
    },
    {
        "slug": "kaamsetu/household/bathroom-faucet-drip-cartridge",
        "ifixit_id": "KS-PLUMB-03",
        "title": "Bathroom or Kitchen Mixer Tap Dripping (Ceramic Cartridge & Aerator)",
        "device_name": "Single-Lever Faucet / Bibcock Tap",
        "service_domain": "plumbing",
        "guide_type": "household_sop",
        "difficulty": "Easy",
        "risk_level": "low",
        "summary": "Stops constant tap dripping or low aerator pressure caused by hard-water lime scale on the aerator mesh or worn ceramic disc cartridge.",
        "tools": ["Allen Hex Key (2.5mm/3mm)", "Adjustable Wrench", "White Vinegar"],
        "parts": ["35mm/40mm Ceramic Cartridge or Silicone O-Ring"],
        "steps": [
            {"stepNo": 1, "instruction": "Turn off the under-sink / wall angle valve and unscrew the tip aerator nozzle to soak lime scale in vinegar for 15 minutes.", "safetyHint": "Verify water stops flowing before removing the lever handle."},
            {"stepNo": 2, "instruction": "Pop off the tiny red/blue cap under the lever, loosen the grub screw with an Allen key, lift the handle, and inspect or swap the ceramic cartridge.", "safetyHint": "Bring the old cartridge size (35mm vs 40mm) to match replacement cleanly."},
        ],
        "local_media_ref": "/guides/plumbing.svg",
    },
    {
        "slug": "kaamsetu/household/washing-machine-drain-vibration-triage",
        "ifixit_id": "KS-APPL-WASH-01",
        "title": "Front / Top-Load Washing Machine Not Draining Water or Heavy Spin Vibration",
        "device_name": "Washing Machine (LG / Samsung / Bosch / IFB / Whirlpool)",
        "service_domain": "appliance",
        "guide_type": "household_sop",
        "difficulty": "Easy",
        "risk_level": "low",
        "summary": "Solves common OE/5E drain errors caused by coins/lint in the front coin trap filter and spin banging caused by unlevelled leveling feet.",
        "tools": ["Shallow Tray & Towels", "Spirit Level / Coin Wrench"],
        "parts": ["Coin Trap Gasket (if leaking)"],
        "steps": [
            {"stepNo": 1, "instruction": "Unplug the washing machine and open the small bottom-front coin trap service flap, draining residual water cleanly via the black emergency tube.", "safetyHint": "Ensure mains plug is out and floor around plug is dry."},
            {"stepNo": 2, "instruction": "Unscrew the coin trap filter cap counter-clockwise and remove coins, hairpins, or lint blocking the impeller.", "safetyHint": "Check impeller blades spin freely with a finger before reinstalling."},
            {"stepNo": 3, "instruction": "For heavy banging during spin, adjust the 4 rubber bottom feet so all corners sit planted with zero rocking.", "safetyHint": "If drain pump stays silent or drum bearing roars loudly, book an appliance technician."},
        ],
        "local_media_ref": "/guides/ac.svg",
    },
    {
        "slug": "kaamsetu/household/ceiling-fan-slow-capacitor-check",
        "ifixit_id": "KS-ELEC-FAN-01",
        "title": "Ceiling Fan Running Slow, Humming, or Wobbling Diagnostic",
        "device_name": "Ceiling Fan & Regulator",
        "service_domain": "electrical",
        "guide_type": "household_sop",
        "difficulty": "Moderate",
        "risk_level": "medium",
        "summary": "Explains slow-speed capacitor wear vs step-regulator bypass test vs blade screw wobble balance; requires MCB isolation.",
        "tools": ["Insulated Screwdriver", "Line Tester", "Dry Microfiber Cloth"],
        "parts": ["2.25uF / 2.5uF 440V Fan Condenser (technician advised if uncomfortable on ladder)"],
        "steps": [
            {"stepNo": 1, "instruction": "Clean heavy dust buildup evenly from all three fan blades and check whether blade-shank screws have loosened.", "safetyHint": "Switch OFF BOTH wall switch AND room MCB before reaching near fan blades."},
            {"stepNo": 2, "instruction": "If the fan turns sluggishly even at regulator step 5 after cleaning, the 2.25uF/2.5uF cylindrical capacitor or wall dimmer has weakened — book a Cooperative Electrician if uncomfortable working at ceiling height.", "safetyHint": "Capacitors can retain small charge; touch terminals together via insulated screwdriver only with MCB OFF."},
        ],
        "local_media_ref": "/guides/pump.svg",
    },
    {
        "slug": "kaamsetu/household/ro-water-purifier-low-flow-triage",
        "ifixit_id": "KS-APPL-RO-01",
        "title": "RO Water Purifier Slow Flow, Bad Taste, or Tank Not Filling",
        "device_name": "RO / UV Water Purifier (Kent / Aquaguard / Pureit / Livpure)",
        "service_domain": "appliance",
        "guide_type": "household_sop",
        "difficulty": "Easy",
        "risk_level": "low",
        "summary": "Checks inlet raw-water valve, choked pre-filter spun candle, and reject-line kink before blaming the booster pump or RO membrane.",
        "tools": ["Filter Housing Spanner", "Bowl & Clean Towel"],
        "parts": ["10-inch Spun Sediment Filter Candle"],
        "steps": [
            {"stepNo": 1, "instruction": "Verify the blue raw-water feed tap near the wall line is open parallel to the pipe and check that the drain reject pipe is not kinked.", "safetyHint": "Switch OFF the RO power adapter before opening filter housings."},
            {"stepNo": 2, "instruction": "Open the external translucent pre-filter bottle with the housing wrench; if the white spun candle is dark brown/muddy, replace it and flush 1 minute.", "safetyHint": "Keep electrical SMPS adapter completely dry while opening filter housing."},
        ],
        "local_media_ref": "/guides/plumbing.svg",
    },
    {
        "slug": "kaamsetu/mobile/iphone-modern-triage-12-16",
        "ifixit_id": "KS-MOB-IPHONE-01",
        "title": "Modern Apple iPhone (iPhone 12-16) Charging, Display Blackout & Battery Health Check",
        "device_name": "Apple iPhone Series (12 / 13 / 14 / 15 / 16)",
        "service_domain": "mobile",
        "guide_type": "household_sop",
        "difficulty": "Moderate",
        "risk_level": "medium",
        "summary": "Non-invasive triage for iPhones not charging, frozen black screen (Force Restart), speaker muffling, and Battery Service warnings.",
        "tools": ["Wooden Toothpick (port lint only)", "MFi Lightning / USB-C Cable"],
        "parts": ["Replacement Battery / OLED Display Assembly (certified service if swollen/cracked)"],
        "steps": [
            {"stepNo": 1, "instruction": "Tap Volume Up once, tap Volume Down once, then hold Side Power button for 15 seconds until the Apple logo forces a clean hardware reboot.", "safetyHint": "Do not apply heat or pry screen unless you have calibrated tools and display adhesive."},
            {"stepNo": 2, "instruction": "Clean compressed lint carefully from the Lightning/USB-C port using a wooden toothpick and test with a known-good charger for 20 minutes.", "safetyHint": "If screen glass is lifting from battery swelling, do not charge — book mobile repair."},
        ],
        "local_media_ref": "/guides/pump.svg",
    },
    {
        "slug": "kaamsetu/automotive/two-wheeler-cold-start-chain-triage",
        "ifixit_id": "KS-AUTO-BIKE-01",
        "title": "Two-Wheeler / Motorcycle Cold-Start Struggle, Chain Slack & Battery Triage",
        "device_name": "Motorcycle / Scooter (Royal Enfield / Honda / Hero / Bajaj / TVS / Yamaha)",
        "service_domain": "automotive",
        "guide_type": "household_sop",
        "difficulty": "Easy",
        "risk_level": "low",
        "summary": "Covers kill-switch/side-stand sensor interlocks, weak 12V starter clicks, dry/noisy drive chain lubrication, and spark-plug check.",
        "tools": ["Dry Rag & Chain Lube", "10mm/12mm Spanner", "Center Stand"],
        "parts": ["Spark Plug or 12V Battery (if cranking voltage < 11.8V)"],
        "steps": [
            {"stepNo": 1, "instruction": "Put the bike on its center stand in Neutral, ensure the red handlebar kill switch is ON, and confirm side-stand is fully retracted (many FI bikes block ignition on stand).", "safetyHint": "Keep engine area cool before touching exhaust pipes or spark plug cap."},
            {"stepNo": 2, "instruction": "Listen when pressing self-start: rapid clicking with dim headlamp points to a weak 12V battery; squeaking at the rear wheel indicates a dry chain needing kerosene/brush clean and chain lube.", "safetyHint": "Clean and lubricate the drive chain with the engine switched OFF — never rotate wheels by engine power while hands are near sprockets."},
        ],
        "local_media_ref": "/guides/pump.svg",
    },
]


def init_db(conn: sqlite3.Connection):
    cur = conn.cursor()
    cur.executescript(
        """
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        PRAGMA temp_store = MEMORY;
        PRAGMA cache_size = -128000;

        DROP TABLE IF EXISTS devices;
        DROP TABLE IF EXISTS guides;
        DROP TABLE IF EXISTS knowledge_fts;

        CREATE TABLE devices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT UNIQUE NOT NULL,
            title TEXT NOT NULL,
            service_domain TEXT NOT NULL,
            parent_hints TEXT NOT NULL DEFAULT '',
            summary TEXT NOT NULL DEFAULT '',
            troubleshooting TEXT NOT NULL DEFAULT '',
            subdevices_json TEXT NOT NULL DEFAULT '[]',
            linked_guide_slugs_json TEXT NOT NULL DEFAULT '[]'
        );

        CREATE TABLE guides (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT UNIQUE NOT NULL,
            ifixit_id TEXT NOT NULL DEFAULT '',
            title TEXT NOT NULL,
            device_name TEXT NOT NULL DEFAULT '',
            service_domain TEXT NOT NULL,
            guide_type TEXT NOT NULL DEFAULT 'repair',
            difficulty TEXT NOT NULL DEFAULT 'Moderate',
            risk_level TEXT NOT NULL DEFAULT 'low',
            summary TEXT NOT NULL DEFAULT '',
            tools_json TEXT NOT NULL DEFAULT '[]',
            parts_json TEXT NOT NULL DEFAULT '[]',
            steps_json TEXT NOT NULL DEFAULT '[]',
            local_media_ref TEXT NOT NULL DEFAULT '',
            source_type TEXT NOT NULL DEFAULT 'ifixit_offline'
        );

        CREATE VIRTUAL TABLE knowledge_fts USING fts5(
            record_id UNINDEXED,
            record_kind UNINDEXED,
            service_domain UNINDEXED,
            title,
            device_or_parent,
            body_text,
            tokenize='porter unicode61'
        );

        CREATE INDEX idx_guides_ifixit_id ON guides (ifixit_id);
        CREATE INDEX idx_guides_domain ON guides (service_domain, risk_level);
        CREATE INDEX idx_devices_domain ON devices (service_domain);
        """
    )
    conn.commit()


def gather_all_files():
    all_tasks = []
    root_str = str(ROOT_IFIXIT)
    for folder in ("Device", "Guide", "Teardown", "Info", "Tools"):
        base = ROOT_IFIXIT / folder
        if not base.exists():
            continue
        for dirpath, _, filenames in os.walk(base):
            for fn in filenames:
                all_tasks.append((root_str, os.path.join(dirpath, fn)))
    return all_tasks


def seed_household_guides(conn: sqlite3.Connection):
    cur = conn.cursor()
    for g in HOUSEHOLD_SEED_GUIDES:
        steps_json = json.dumps(g["steps"], ensure_ascii=False)
        tools_json = json.dumps(g["tools"], ensure_ascii=False)
        parts_json = json.dumps(g["parts"], ensure_ascii=False)
        cur.execute(
            """
            INSERT OR REPLACE INTO guides
            (slug, ifixit_id, title, device_name, service_domain, guide_type, difficulty, risk_level, summary, tools_json, parts_json, steps_json, local_media_ref, source_type)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'kaamsetu_household')
            """,
            (
                g["slug"], g["ifixit_id"], g["title"], g["device_name"], g["service_domain"],
                g["guide_type"], g["difficulty"], g["risk_level"], g["summary"],
                tools_json, parts_json, steps_json, g["local_media_ref"],
            ),
        )
        gid = cur.lastrowid
        body = f"{g['summary']} {' '.join(g['tools'])} {' '.join(s['instruction'] for s in g['steps'])}"
        cur.execute(
            "INSERT INTO knowledge_fts (record_id, record_kind, service_domain, title, device_or_parent, body_text) VALUES (?, ?, ?, ?, ?, ?)",
            (gid, "guide", g["service_domain"], g["title"], g["device_name"], body),
        )
    conn.commit()


def main():
    t0 = time.perf_counter()
    print(f"Scanning {ROOT_IFIXIT}...")
    tasks = gather_all_files()
    print(f"Found {len(tasks)} candidate files across Device/Guide/Teardown.")

    conn = sqlite3.connect(str(DB_PATH))
    init_db(conn)
    seed_household_guides(conn)

    cur = conn.cursor()
    workers = min(12, os.cpu_count() or 8)
    print(f"Starting parallel parse with {workers} workers -> {DB_PATH}")

    device_count = 0
    guide_count = 0
    skipped = 0
    fts_batch = []

    with mp.Pool(processes=workers) as pool:
        for res in pool.imap_unordered(parse_single_file, tasks, chunksize=300):
            if res is None:
                skipped += 1
                continue
            kind, rec = res
            if kind == "device":
                try:
                    cur.execute(
                        """
                        INSERT OR IGNORE INTO devices
                        (slug, title, service_domain, parent_hints, summary, troubleshooting, subdevices_json, linked_guide_slugs_json)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            rec["slug"], rec["title"], rec["service_domain"],
                            rec["parent_hints"], rec["summary"], rec["troubleshooting"],
                            rec["subdevices_json"], rec["linked_guide_slugs_json"],
                        ),
                    )
                    if cur.rowcount > 0:
                        rid = cur.lastrowid
                        fts_batch.append((
                            rid,
                            "device",
                            rec["service_domain"],
                            rec["title"],
                            rec["parent_hints"],
                            f"{rec['summary']} {rec['troubleshooting']}",
                        ))
                        device_count += 1
                except sqlite3.Error:
                    skipped += 1
            else:
                try:
                    cur.execute(
                        """
                        INSERT OR IGNORE INTO guides
                        (slug, ifixit_id, title, device_name, service_domain, guide_type, difficulty, risk_level, summary, tools_json, parts_json, steps_json, local_media_ref, source_type)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            rec["slug"], rec["ifixit_id"], rec["title"], rec["device_name"],
                            rec["service_domain"], rec["guide_type"], rec["difficulty"],
                            rec["risk_level"], rec["summary"], rec["tools_json"],
                            rec["parts_json"], rec["steps_json"], rec["local_media_ref"],
                            rec["source_type"],
                        ),
                    )
                    if cur.rowcount > 0:
                        rid = cur.lastrowid
                        steps_list = json.loads(rec["steps_json"])
                        steps_txt = " ".join(s.get("instruction", "") for s in steps_list)
                        tools_txt = " ".join(json.loads(rec["tools_json"]))
                        fts_batch.append((
                            rid,
                            "guide",
                            rec["service_domain"],
                            rec["title"],
                            rec["device_name"],
                            f"{rec['summary']} {tools_txt} {steps_txt}",
                        ))
                        guide_count += 1
                except sqlite3.Error:
                    skipped += 1

            if len(fts_batch) >= 2000:
                cur.executemany(
                    "INSERT INTO knowledge_fts (record_id, record_kind, service_domain, title, device_or_parent, body_text) VALUES (?, ?, ?, ?, ?, ?)",
                    fts_batch,
                )
                conn.commit()
                fts_batch.clear()
                total_done = device_count + guide_count
                if total_done % 20000 == 0:
                    print(f"  Progress: {total_done} indexed ({device_count} devices, {guide_count} guides) in {time.perf_counter()-t0:.1f}s")

    if fts_batch:
        cur.executemany(
            "INSERT INTO knowledge_fts (record_id, record_kind, service_domain, title, device_or_parent, body_text) VALUES (?, ?, ?, ?, ?, ?)",
            fts_batch,
        )
        conn.commit()

    print("Optimizing FTS5 index & switching journal to DELETE...")
    cur.execute("INSERT INTO knowledge_fts(knowledge_fts) VALUES('optimize')")
    conn.commit()
    cur.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    cur.execute("PRAGMA journal_mode = DELETE")
    conn.close()

    elapsed = time.perf_counter() - t0
    size_mb = DB_PATH.stat().st_size / (1024 * 1024)
    print(f"DONE in {elapsed:.1f}s | Devices={device_count} | Guides={guide_count} | HouseholdSeeds={len(HOUSEHOLD_SEED_GUIDES)} | Skipped={skipped} | DBSize={size_mb:.1f} MB")


if __name__ == "__main__":
    main()
