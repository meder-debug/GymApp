"""Builds the exercise library the app ships with.

Run from mobile/:   python scripts/build_library.py

Reads
  ../.cache/exercises-dataset/      (cloned here if missing; MIT text, media (c) Gym visual)
  content/curated.json              hand-written names, mistakes and tempo for the common exercises,
                                    and steps where the dataset's don't match the animation
  content/machines.json             the machine catalogue ("Find it in the gym")
  content/attachments.json          the cable handles and bars (rope, V-handle...), with what they are for
  content/names_fr.tsv              French names (id <TAB> name)
Writes
  assets/ex/i/<id>.jpg              180x180 thumbnail (copied as is)
  assets/ex/v/<id>.mp4              the 180x180 GIF converted to H.264 (10x smaller, playable at 0.5x)
  src/data/generated/library.json   exercises + machines
  src/data/generated/media.ts       require() maps for the media

The media keeps its 180x180 size: that is what Gym visual's permission covers. It must be licensed
from Gym visual before any public release (see CLAUDE.md).
"""
import json
import os
import re
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
MOBILE = os.path.dirname(HERE)
REPO = os.path.dirname(MOBILE)
DATASET = os.path.join(REPO, ".cache", "exercises-dataset")
CONTENT = os.path.join(MOBILE, "content")
IMG_OUT = os.path.join(MOBILE, "assets", "ex", "i")
VID_OUT = os.path.join(MOBILE, "assets", "ex", "v")
GEN_OUT = os.path.join(MOBILE, "src", "data", "generated")

# Dataset muscle names -> the app's muscle keys (the tiles on the Exercises screen).
TARGET = {
    "pectorals": "chest", "serratus anterior": "chest",
    "lats": "back", "upper back": "back", "traps": "back", "levator scapulae": "back",
    "delts": "shoulders", "biceps": "biceps", "triceps": "triceps", "forearms": "forearms",
    "abs": "abs", "spine": "lowerBack", "glutes": "glutes", "quads": "quads",
    "hamstrings": "hamstrings", "calves": "calves", "adductors": "innerThigh",
    "abductors": "outerThigh", "cardiovascular system": "cardio",
}
SECONDARY = {
    "shoulders": "shoulders", "deltoids": "shoulders", "rear deltoids": "shoulders",
    "rotator cuff": "shoulders", "hamstrings": "hamstrings", "forearms": "forearms",
    "wrist flexors": "forearms", "wrist extensors": "forearms", "wrists": "forearms",
    "grip muscles": "forearms", "hands": "forearms", "triceps": "triceps", "biceps": "biceps",
    "brachialis": "biceps", "quadriceps": "quads", "calves": "calves", "soleus": "calves",
    "glutes": "glutes", "core": "abs", "abdominals": "abs", "lower abs": "abs", "chest": "chest",
    "upper chest": "chest", "obliques": "obliques", "lower back": "lowerBack",
    "rhomboids": "back", "trapezius": "back", "traps": "back", "upper back": "back", "back": "back",
    "latissimus dorsi": "back", "lats": "back", "inner thighs": "innerThigh", "groin": "innerThigh",
}
EQUIP_GROUP = {
    "leverage machine": "machine", "sled machine": "machine", "smith machine": "machine",
    "stationary bike": "machine", "elliptical machine": "machine", "stepmill machine": "machine",
    "skierg machine": "machine", "upper body ergometer": "machine",
    "cable": "cable", "dumbbell": "dumbbell",
    "barbell": "barbell", "ez barbell": "barbell", "olympic barbell": "barbell", "trap bar": "barbell",
    "body weight": "bodyweight", "weighted": "bodyweight", "assisted": "bodyweight",
}
OBLIQUE = re.compile(r"oblique|twist|side bend|side crunch|russian|wood ?chop|windmill|side plank|side bridge|pallof|judo flip|seesaw")
FULL_BODY = re.compile(r"burpee|thruster|clean|snatch|swing|get up|man maker|bear crawl|mountain climber|jerk|battling|farmers walk|push press|jack jump|astride jump|skater|sprawl|inchworm")
HOLD = re.compile(r"plank|wall sit|l-sit|hollow hold|dead hang")

# Moves with a jump or a flight phase (Settings: "No jumping"). Running on a machine is not one.
JUMP_NAME = re.compile(r"jump|\bhops?\b|burpee|jumping jack|jack jump|jack burpee|skater|plyo|clap push|"
                       r"\bskip|sprint|\brun\b|running|quick feet|ski step|scissor jumps|bound")
JUMP_STEPS = re.compile(r"\b(jump|hop|leap)(s|ing)?\b")
NOT_JUMP_STEPS = re.compile(r"jump (up )?(to|onto) (grab|the bar|the bars|the handles)|jump up to|step or jump")
# Lying, sitting or kneeling on the floor: needs a mat (Settings: "No floor exercises").
FLOOR_NAME = re.compile(r"\blying\b|supine|prone|kneeling|on floor|floor |all fours|plank|crunch|sit-up|sit up|"
                        r"\bbridge|dead bug|bird dog|flutter|v-up|hollow|superman|glute kick|fire hydrant|"
                        r"donkey kick|leg raise|knee push|hip raise|reverse hyper|russian twist|seated twist|"
                        r"windshield|jackknife|bicycle|scissor kick|frog|pigeon|cobra|child")
FLOOR_START = re.compile(r"^(lie|lay|begin by lying|start by lying|kneel|get on (your )?(hands and knees|all fours)|"
                         r"start on (your )?(hands and knees|all fours|the floor)|sit on the (floor|ground|mat)|"
                         r"start (in|on) (a |the )?(plank|kneeling|forearm|side)|get into a (plank|push-up|kneeling)|"
                         r"place your forearms on the (floor|ground))")
OFF_FLOOR = re.compile(r"bench|machine|pad\b|ball|chair|box|step|platform|bars?\b|captain|roman chair|"
                       r"hyperextension|preacher|seat")
NEVER_FLOOR_EQUIP = {"leverage machine", "sled machine", "smith machine", "stationary bike", "elliptical machine",
                     "stepmill machine", "skierg machine", "upper body ergometer"}

# Cable handles and bars. Checked against the animations for the exercises the plan uses.
ATTACH_IDS = {
    "0150": "long-bar", "0245": "long-bar", "0198": "long-bar", "0197": "long-bar", "2330": "long-bar",
    "0218": "long-bar", "0159": "long-bar", "0160": "long-bar",
    "0861": "close-grip", "0239": "close-grip", "0213": "close-grip", "0234": "close-grip", "0236": "close-grip",
    "0818": "close-grip",
    "0241": "v-bar",
    "0201": "short-bar", "0207": "short-bar", "0868": "short-bar", "0238": "short-bar", "0246": "short-bar",
    "1630": "short-bar",
    "0175": "rope", "0874": "rope",
    "0228": "ankle-strap", "0168": "ankle-strap",
    "0007": "single-handle", "3563": "single-handle", "0178": "single-handle", "0227": "single-handle",
    "0860": "single-handle", "1728": "single-handle", "0202": "single-handle",
    "3235": None,  # a leg curl, not a curl with a bar
}
ATTACH_RULES = [  # (pattern on the cleaned lower-case name, attachment); the first match wins
    (re.compile(r"rope|face pull"), "rope"),
    (re.compile(r"v-bar.*pushdown|pushdown.*v-bar"), "v-bar"),
    (re.compile(r"v-bar|twin handle|parallel grip"), "close-grip"),
    (re.compile(r"glute kickback|hip (adduction|abduction|extension)"), "ankle-strap"),
    (re.compile(r"one arm|one-arm|single-arm|single arm|alternate|stirrup|lateral raise|\bfly\b|crossover|cross-over|concentration"), "single-handle"),
    (re.compile(r"wide-grip|wide grip"), "long-bar"),
    (re.compile(r"pushdown|\bcurl\b|upright row|straight arm pulldown|straight-arm|shrug"), "short-bar"),
]
LOWER_FIRST = re.compile(r"squat|leg press|bench press|lunge|\bdips?\b|push-up|push up|romanian|stiff leg|good morning|hack|pistol|sissy")
PULL = re.compile(r"row|pulldown|pull-up|pull up|chin-up|chin up|pull through|face pull|high pull")
SQUEEZE = re.compile(r"\bfly\b|crossover|cross-over|pec deck|adduction|abduction")
LIFT = re.compile(r"curl|raise|shrug|deadlift|swing|bridge|thrust|extension|crunch|kickback|sit-up|good morning|hyperextension")


def log(*a):
    print(*a, flush=True)


def ensure_dataset():
    if os.path.isdir(os.path.join(DATASET, "data")):
        return
    os.makedirs(os.path.dirname(DATASET), exist_ok=True)
    log("cloning the dataset (about 300 MB)...")
    subprocess.run(["git", "clone", "--depth", "1",
                    "https://github.com/hasaneyldrm/exercises-dataset.git", DATASET], check=True)


def fix_text(s):
    return re.sub(r"\s+", " ", s.replace("в°", "°")).strip()


def clean_name(name):
    n = fix_text(name)
    n = re.sub(r"\s*\((male|female)\)", "", n)
    n = re.sub(r"\bv\. ?(\d)", r"v\1", n)
    n = n.replace("(back pov)", "(back view)").replace("(side pov)", "(side view)")
    n = n.replace("_shoulder", "").replace("peacher", "preacher").replace("revers fly", "reverse fly")
    n = n.replace("sitted", "seated").replace("squad stretch", "quad stretch").replace("hyght", "high")
    n = n.replace("revers ", "reverse ").replace("side bent", "side bend").replace("hug keens", "hug knees")
    n = re.sub(r"^lever ", "machine ", n)
    n = re.sub(r"^sled ", "", n)
    return n[0].upper() + n[1:]


def drop_generic_repeat(steps_en, steps_fr):
    if steps_en and re.match(r"^Repeat for the desired number of repetitions\.?$", steps_en[-1].strip()):
        steps_en = steps_en[:-1]
        if len(steps_fr) == len(steps_en) + 1:
            steps_fr = steps_fr[:-1]
    return steps_en, steps_fr


def tempo_kind(name, kind):
    if kind != "strength":
        return None
    if LOWER_FIRST.search(name):
        return "lower"
    if PULL.search(name):
        return "pull"
    if SQUEEZE.search(name):
        return "squeeze"
    if LIFT.search(name) and "press" not in name:
        return "lift"
    return "push"


def to_mp4(src, dst):
    if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
        return
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-movflags", "+faststart",
                    "-pix_fmt", "yuv420p", "-c:v", "libx264", "-profile:v", "main", "-preset", "slow",
                    "-crf", "26", "-an", dst], check=True)


def main():
    ensure_dataset()
    raw = json.load(open(os.path.join(DATASET, "data", "exercises.json"), encoding="utf-8"))
    curated = json.load(open(os.path.join(CONTENT, "curated.json"), encoding="utf-8"))
    machines = json.load(open(os.path.join(CONTENT, "machines.json"), encoding="utf-8"))
    attachments = json.load(open(os.path.join(CONTENT, "attachments.json"), encoding="utf-8"))
    attachment_ids = {a["id"] for a in attachments}
    for i, a in ATTACH_IDS.items():
        if a is not None and a not in attachment_ids:
            sys.exit(f"ATTACH_IDS: unknown attachment {a} for {i}")
    names_fr = {}
    tsv = os.path.join(CONTENT, "names_fr.tsv")
    if os.path.exists(tsv):
        for line in open(tsv, encoding="utf-8"):
            if "\t" in line and not line.startswith("#"):
                k, v = line.rstrip("\n").split("\t", 1)
                names_fr[k.strip()] = v.strip()

    by_id = {x["id"]: x for x in raw}
    for k in curated:
        if k not in by_id:
            sys.exit(f"curated.json: unknown exercise id {k}")

    exercises = []
    for x in raw:
        name = fix_text(x["name"])
        target = TARGET.get(x["target"])
        if target is None:
            continue
        kind = "strength"
        if "stretch" in name:
            kind = "stretch"
        elif target == "cardio":
            kind = "cardio"
        elif HOLD.search(name):
            kind = "hold"
        c = curated.get(x["id"], {})
        if c.get("k"):             # hand-picked kind (a mobility move used as a held stretch)
            kind = c["k"]
        if target == "abs" and (OBLIQUE.search(name) or x["muscle_group"] == "obliques"):
            target = "obliques"
        sec = []
        for m in [x["muscle_group"], *x["secondary_muscles"]]:
            k = SECONDARY.get(m.lower())
            if k and k != target and k not in sec:
                sec.append(k)
        tags = []
        if kind == "stretch":
            tags.append("stretching")
        if FULL_BODY.search(name):
            tags.append("fullBody")
        se, sf = drop_generic_repeat([fix_text(s) for s in x["instruction_steps"]["en"]],
                                     [fix_text(s) for s in x["instruction_steps"]["fr"]])
        if c.get("steps"):         # hand-written where the dataset's steps don't match the animation
            se, sf = c["steps"]["en"], c["steps"]["fr"]
        low = name.lower()
        all_steps = " ".join(se).lower()
        if "jump" in c:
            jump = c["jump"]
        elif x["equipment"] in NEVER_FLOOR_EQUIP:
            jump = False
        else:
            jump = bool(JUMP_NAME.search(low)) or (bool(JUMP_STEPS.search(all_steps)) and not NOT_JUMP_STEPS.search(all_steps))
        if "floor" in c:
            floor = c["floor"]
        elif x["equipment"] in NEVER_FLOOR_EQUIP or OFF_FLOOR.search(" ".join(se[:2]).lower()):
            floor = False
        else:
            floor = bool(FLOOR_NAME.search(low)) or bool(FLOOR_START.search(se[0].lower() if se else ""))
        if floor:
            tags.append("floor")
        if jump:
            tags.append("jump")
        e = {
            "id": x["id"],
            "n": {"en": c.get("en") or clean_name(name), "fr": c.get("fr") or names_fr.get(x["id"])},
            "t": target,
            "s": sec,
            "eq": x["equipment"],
            "g": EQUIP_GROUP.get(x["equipment"], "other"),
            "k": kind,
            "st": {"en": se, "fr": sf},
        }
        if tags:
            e["tags"] = tags
        tp = c.get("tp") or tempo_kind(name, kind)
        if tp and tp != "none":
            e["tp"] = tp
        if c.get("pop"):
            e["p"] = c["pop"]
        if c.get("mistakes"):
            e["mi"] = c["mistakes"]
        if c.get("breath"):
            e["br"] = c["breath"]
        if x["equipment"] == "cable":
            att = ATTACH_IDS[x["id"]] if x["id"] in ATTACH_IDS else next((a for pat, a in ATTACH_RULES if pat.search(clean_name(name).lower())), None)
            if att:
                e["a"] = att
        exercises.append(e)

    known = {e["id"] for e in exercises}
    claimed = {}
    out_machines = []
    for m in machines:
        ids = []
        rule = m.get("match")
        if rule:
            pat = re.compile(rule.get("name", "."))
            eqs = set(rule.get("equipment", []))
            for x in raw:
                if x["id"] in known and (not eqs or x["equipment"] in eqs) and pat.search(fix_text(x["name"])):
                    ids.append(x["id"])
        for i in m.get("ids", []):
            if i not in by_id:
                sys.exit(f"machines.json: {m['id']} lists unknown id {i}")
            if i not in ids:
                ids.append(i)
        ids = [i for i in ids if i not in set(m.get("exclude", []))]
        if m.get("rest"):          # the catch-all (cable station): whatever no other machine took
            ids = [i for i in ids if i not in claimed]
        if m["photo"] not in ids:
            ids.insert(0, m["photo"])
        for i in ids:
            if m.get("free"):      # free weights do not make an exercise a "machine" exercise
                continue
            claimed.setdefault(i, m["id"])
        out_machines.append({"id": m["id"], "region": m["region"], "n": m["name"], "f": m["find"],
                             "photo": m["photo"], "ids": ids, **({"free": True} if m.get("free") else {})})
        log(f"  {m['id']:<22} {len(ids):>4} exercises")
    for e in exercises:
        if e["id"] in claimed:
            e["m"] = claimed[e["id"]]

    # Media
    os.makedirs(IMG_OUT, exist_ok=True)
    os.makedirs(VID_OUT, exist_ok=True)
    jobs = []
    for e in exercises:
        x = by_id[e["id"]]
        img = os.path.join(DATASET, x["image"])
        dst = os.path.join(IMG_OUT, e["id"] + ".jpg")
        if not os.path.exists(dst):
            shutil.copyfile(img, dst)
        jobs.append((os.path.join(DATASET, x["gif_url"]), os.path.join(VID_OUT, e["id"] + ".mp4")))
    log(f"converting {len(jobs)} animations...")
    with ThreadPoolExecutor(max_workers=os.cpu_count() or 4) as pool:
        list(pool.map(lambda j: to_mp4(*j), jobs))

    os.makedirs(GEN_OUT, exist_ok=True)
    exercises.sort(key=lambda e: e["id"])
    with open(os.path.join(GEN_OUT, "library.json"), "w", encoding="utf-8") as f:
        out_att = [{"id": a["id"], "n": a["name"], "look": a["look"], "use": a["use"]} for a in attachments]
        json.dump({"exercises": exercises, "machines": out_machines, "attachments": out_att}, f,
                  ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(GEN_OUT, "media.ts"), "w", encoding="utf-8") as f:
        f.write("// Generated by scripts/build_library.py. Do not edit.\n")
        f.write("// Media (c) Gym visual, https://gymvisual.com/ (180x180, used with attribution).\n\n")
        f.write("export const thumbs: Record<string, number> = {\n")
        for e in exercises:
            f.write(f"  '{e['id']}': require('../../../assets/ex/i/{e['id']}.jpg'),\n")
        f.write("};\n\nexport const videos: Record<string, number> = {\n")
        for e in exercises:
            f.write(f"  '{e['id']}': require('../../../assets/ex/v/{e['id']}.mp4'),\n")
        f.write("};\n")

    fr_missing = sum(1 for e in exercises if not e["n"]["fr"])
    log(f"{len(exercises)} exercises, {len(out_machines)} machines, {fr_missing} without a French name")
    from collections import Counter
    log("targets:", Counter(e["t"] for e in exercises).most_common())
    log("kinds:", Counter(e["k"] for e in exercises).most_common())
    log("full body:", sum(1 for e in exercises if "fullBody" in e.get("tags", [])))
    log("floor:", sum(1 for e in exercises if "floor" in e.get("tags", [])),
        "jump:", sum(1 for e in exercises if "jump" in e.get("tags", [])))
    log("attachments:", Counter(e["a"] for e in exercises if "a" in e).most_common(),
        "cable without one:", sum(1 for e in exercises if e["eq"] == "cable" and "a" not in e))


if __name__ == "__main__":
    main()
