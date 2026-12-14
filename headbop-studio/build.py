"""Builds index.html from template.html with the built-in characters embedded.

Run from this folder: python3 build.py
"""
import base64, json, pathlib

here = pathlib.Path(__file__).parent
ref = here.parent / "reference"


def data_url(path, mime):
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode()


# Character 1 (410 x 609): head tucks behind the collar, raised hand grooves.
collar = [[0, 96], [158, 96], [163, 91], [174, 90], [182, 87], [188, 90], [196, 96], [206, 99], [218, 93],
          [226, 86], [233, 82], [242, 82], [248, 86], [410, 86]]
hand1 = [[115, 133], [115, 96], [119, 83], [124, 67], [127, 60], [134, 58], [138, 64], [138, 86], [143, 91],
         [149, 87], [156, 87], [160, 92], [155, 104], [150, 116], [149, 133]]
head1 = [[0, 0], [410, 0]] + collar[::-1]
hair1 = [[0, 0], [410, 0], [410, 56], [238, 56], [230, 58], [215, 57], [200, 57], [185, 58], [172, 60],
         [160, 62], [0, 62]]
char1 = {
    "id": "b1", "name": {"he": "מעיל שחור", "en": "Black coat"},
    "src": data_url(ref / "character.jpg", "image/jpeg"),
    "backdrop": "stage", "motion": {"float": 0},
    "rig": {
        "bg": {"mode": "remove", "tol": 28, "clean": 0, "holes": False},
        "limbOwn": [[[188, 334], [218, 334], [212, 420], [204, 480], [196, 560], [162, 560], [172, 470], [182, 400]]],
        "head": {"poly": head1, "feather": 1, "wf": 2}, "neckCap": False, "headSub": [hand1], "headBox": [158, 0, 245, 100],
        "hair": {"poly": hair1, "feather": 3, "pivot": [205, 60]},
        "hole": {"poly": head1, "feather": 0},
        "neck": [206, 100], "facing": "front", "headBehind": True,
        "neckFill": {"poly": [[189, 82], [221, 82], [221, 100], [189, 100]], "y0": 82, "y1": 100,
                     "c0": "#7d6460", "c1": "#3a2f36"},
        "hand": {"poly": hand1, "hole": [p for p in hand1 if p[1] < 120] + [[149, 120], [115, 120]],
                 "pivot": [132, 134], "behind": False, "sign": 1, "gain": 1},
        "hip": {"y": 322, "f": 12, "x": 208},
        "limbs": [
            {"id": "legL", "kind": "leg", "side": "L", "pts": [[168, 338], [156, 450], [156, 572]], "w": [66, 52], "sign": 1, "on": True},
            {"id": "legR", "kind": "leg", "side": "R", "pts": [[230, 338], [222, 446], [214, 585]], "w": [58, 52], "sign": -1, "on": True},
        ],
    },
}

# Character 2 (720 x 1051): flying, looks left, back arm pumps from behind the shoulder.
head2 = [[160, 0], [480, 0], [480, 148], [432, 158], [398, 178], [368, 214], [348, 262], [300, 266],
         [262, 258], [236, 244], [218, 232], [170, 160], [150, 90]]
hole2 = [[x, y - 13 if y > 140 else y] for x, y in head2]
hair2 = [[150, 0], [480, 0], [480, 70], [420, 78], [380, 86], [330, 96], [280, 104], [240, 112], [200, 122],
         [150, 120]]
arm2 = [[512, 228], [545, 238], [585, 290], [628, 340], [640, 410], [612, 465], [604, 525], [570, 534],
        [516, 528], [512, 486], [544, 424], [548, 392], [524, 362], [510, 300]]
char2 = {
    "id": "b2", "name": {"he": "גיבור עף", "en": "Flying hero"},
    "src": data_url(ref / "character2.jpg", "image/jpeg"),
    "backdrop": "sky", "motion": {"float": 45, "bounce": 0, "sway": 30, "hand": 35, "shadow": 0}, "flags": {"legOpp": False, "legStyle": "kick"},
    "rig": {
        "bg": {"mode": "remove", "tol": 30, "clean": 2},
        "head": {"poly": head2, "feather": 4}, "headBox": [175, 0, 470, 270],
        "hair": {"poly": hair2, "feather": 8, "pivot": [300, 110]},
        "hole": {"poly": hole2, "feather": 4},
        "neck": [360, 250], "facing": "left", "headBehind": False,
        "hand": {"poly": arm2, "hole": [[x + 14, y] if (x < 530 and y < 380) else [x, y] for x, y in arm2],
                 "pivot": [522, 246], "behind": True, "sign": -1, "gain": 1.8},
        "hip": None,
        "limbs": [
            {"id": "armL", "kind": "arm", "side": "L", "pts": [[330, 420], [245, 560], [120, 300]], "w": [110, 125], "sign": 1, "on": False, "sep": True},
            {"id": "legs", "kind": "leg", "side": "L", "pts": [[446, 806], [548, 968]], "w": [0, 175], "sign": -1, "on": True},
        ],
    },
}

builtin = json.dumps([char1, char2], ensure_ascii=False).replace("<", "\\u003c")
page = (here / "template.html").read_text().replace("__BUILTIN__", builtin)
(here / "index.html").write_text(
    '<!doctype html>\n<html lang="he"><meta charset="utf-8">'
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' + page)
print("wrote index.html", len(page) // 1024, "KB")
