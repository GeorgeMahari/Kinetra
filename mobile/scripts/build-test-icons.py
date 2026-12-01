"""Builds the 20 test icons (one per physical test) as SVG.

Style, identical for every icon:
- a circular badge, viewBox 0 0 100 100, with a soft pastel gradient, a subtle inner highlight and a
  3 px border in a deeper shade of the same colour;
- line art in 2 px charcoal strokes (#2D3748), round caps and joins;
- geometric people (a circle head, rounded limbs) with flat fills (#CBD5E1 or the badge's tint);
- drawings kept inside the central ~64 % of the circle.

The colour of each badge is the colour of the test's dimension, as in the company's dimension icons.

Writes mobile/assets/tests/<code>.svg (the source, for designers) and
mobile/src/components/brand/testIcons.generated.ts (the same markup, for the app).

    python mobile/scripts/build-test-icons.py
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INK = "#2D3748"
GRAY = "#CBD5E1"

# light, mid (gradient), border, tint (fills inside the drawing)
PALETTE = {
    "blue": ("#E0EDFF", "#BFD8FD", "#3B82F6", "#93C5FD"),
    "green": ("#E3FBEA", "#BBF2CD", "#22C55E", "#86EFAC"),
    "red": ("#FEE7E7", "#FDC9C9", "#EF4444", "#FCA5A5"),
    "orange": ("#FFF0E0", "#FED7AA", "#F97316", "#FDBA74"),
    "teal": ("#D9FAF4", "#A7F0E3", "#14B8A6", "#5EEAD4"),
    "purple": ("#F1EDFF", "#DCD3FE", "#8B5CF6", "#C4B5FD"),
    "yellow": ("#FEFBD8", "#FDEF96", "#EAB308", "#FDE047"),
    "indigo": ("#EBEDFF", "#C9CEFC", "#6366F1", "#A5B4FC"),
    # The brand's own badge (the logo): Kinetra forest green.
    "forest": ("#E3EEE6", "#B9DEC5", "#2F7A4F", "#7CC796"),
}

DIMENSION_COLOUR = {
    "cardio": "blue",
    "recovery": "green",
    "strength": "red",
    "muscularEndurance": "orange",
    "mobility": "teal",
    "balance": "purple",
    "body": "yellow",
}


def stroke(d: str, width: float = 2, colour: str = INK) -> str:
    return (
        f'<path d="{d}" fill="none" stroke="{colour}" stroke-width="{width}" '
        'stroke-linecap="round" stroke-linejoin="round"/>'
    )


def shape(d: str, fill: str) -> str:
    return (
        f'<path d="{d}" fill="{fill}" stroke="{INK}" stroke-width="2" '
        'stroke-linecap="round" stroke-linejoin="round"/>'
    )


def limb(d: str, fill: str = GRAY, width: float = 6) -> str:
    """A rounded limb: a charcoal outline with a flat fill, from one centre line."""
    return stroke(d, width + 4) + stroke(d, width, fill)


def head(x: float, y: float, r: float = 5.5, fill: str = GRAY) -> str:
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{INK}" stroke-width="2"/>'


def heart(x: float, y: float, s: float, fill: str) -> str:
    """A heart whose top centre is (x, y), s units wide."""
    h = s / 2
    d = (
        f"M{x} {y + h * 0.35} C{x - h * 0.2} {y - h * 0.35} {x - h} {y - h * 0.25} {x - h} {y + h * 0.35} "
        f"C{x - h} {y + h * 0.9} {x - h * 0.35} {y + h * 1.25} {x} {y + h * 1.6} "
        f"C{x + h * 0.35} {y + h * 1.25} {x + h} {y + h * 0.9} {x + h} {y + h * 0.35} "
        f"C{x + h} {y - h * 0.25} {x + h * 0.2} {y - h * 0.35} {x} {y + h * 0.35} Z"
    )
    return shape(d, fill)


def ground(x1: float, x2: float, y: float) -> str:
    return stroke(f"M{x1} {y} H{x2}")


def badge(colour: str, art: str, code: str) -> str:
    light, mid, border, _ = PALETTE[colour]
    g = f"g-{code}"
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        f'<defs><linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="{light}"/><stop offset="1" stop-color="{mid}"/></linearGradient></defs>'
        f'<circle cx="50" cy="50" r="46" fill="url(#{g})" stroke="{border}" stroke-width="3"/>'
        '<ellipse cx="50" cy="30" rx="30" ry="15" fill="#FFFFFF" opacity="0.35"/>'
        # The drawing is scaled up a little around the centre, so it fills about two thirds of the badge.
        f'<g transform="translate(50 52) scale(1.12) translate(-50 -52)">{art}</g></svg>'
    )


def icons() -> dict[str, tuple[str, str]]:
    """code -> (dimension, inner art)."""
    T = {k: v[3] for k, v in PALETTE.items()}
    out: dict[str, tuple[str, str]] = {}

    # --- Cardiovascular endurance (blue)
    out["resting_hr"] = (
        "cardio",
        # a chair, a seated person, a heart with a pulse line
        stroke("M58 74 V56 H76 M76 56 V74 M76 56 V40")
        + limb("M64 44 L66 56")
        + limb("M66 56 H52 V72", GRAY, 5)
        + limb("M65 46 L56 52", GRAY, 4)
        + head(64, 36)
        + heart(32, 30, 22, T["blue"])
        + stroke("M22 40 H28 L31 34 L35 46 L38 40 H43", 2)
        + ground(24, 80, 74),
    )
    out["cooper_12min"] = (
        "cardio",
        limb("M48 38 L44 54")
        + limb("M44 54 L52 64 L50 74", GRAY, 5)
        + limb("M44 54 L36 62 L28 60", GRAY, 5)
        + limb("M47 42 L56 48 L62 44", GRAY, 4)
        + limb("M47 42 L38 46", GRAY, 4)
        + head(51, 30)
        + '<circle cx="68" cy="62" r="11" fill="#FFFFFF" stroke="#2D3748" stroke-width="2"/>'
        + stroke("M68 56 V62 L72 65")
        + stroke("M66 49 H70 M68 49 V51")
        + ground(22, 58, 74),
    )
    out["swim_12min"] = (
        "cardio",
        head(30, 46)
        + limb("M36 49 L58 52", GRAY, 6)
        + limb("M40 48 L52 38 L66 40", GRAY, 4)
        + limb("M58 52 L70 50", GRAY, 4)
        + stroke("M20 60 Q26 55 32 60 T44 60 T56 60 T68 60 T80 60", 2, PALETTE["blue"][2])
        + stroke("M24 68 Q30 63 36 68 T48 68 T60 68 T72 68", 2, PALETTE["blue"][2]),
    )

    # --- Cardiovascular recovery (green)
    out["hrr_step"] = (
        "recovery",
        # a step block, a person stepping up, a heart with a falling arrow
        shape("M44 64 H74 V74 H44 Z", T["green"])
        + limb("M58 40 L57 54")
        + limb("M57 54 L62 60 L62 64", GRAY, 5)
        + limb("M57 54 L52 64 L50 74", GRAY, 5)
        + limb("M58 44 L64 52", GRAY, 4)
        + limb("M58 44 L52 51", GRAY, 4)
        + head(59, 32)
        + heart(30, 30, 18, T["green"])
        + stroke("M30 52 V64 M25 59 L30 64 L35 59")
        + ground(22, 80, 74),
    )

    # --- Strength (red)
    out["pulls"] = (
        "strength",
        stroke("M24 26 H76", 3)
        + limb("M40 27 L44 38", GRAY, 4)
        + limb("M60 27 L56 38", GRAY, 4)
        + limb("M50 40 V56")
        + limb("M50 56 L46 70 M50 56 L54 70", GRAY, 5)
        + head(50, 34)
        + stroke("M24 26 V22 M76 26 V22"),
    )
    out["chair_stand_30s"] = (
        "strength",
        stroke("M26 74 V56 H44 M26 56 V40")
        + limb("M52 40 L50 56")
        + limb("M50 56 L54 64 L54 74", GRAY, 5)
        + limb("M51 44 L60 50", GRAY, 4)
        + limb("M51 44 L44 50", GRAY, 4)
        + head(53, 32)
        + stroke("M70 62 V40 M64 46 L70 40 L76 46", 2.5, PALETTE["red"][2])
        + ground(22, 80, 74),
    )
    out["plank"] = (
        "strength",
        limb("M30 54 L66 60")
        + limb("M66 60 L78 66", GRAY, 5)
        + limb("M32 56 L34 66 H42", GRAY, 4)
        + head(25, 50)
        + '<circle cx="58" cy="34" r="9" fill="#FFFFFF" stroke="#2D3748" stroke-width="2"/>'
        + stroke("M58 29 V34 L61 36")
        + ground(20, 82, 67),
    )
    out["broad_jump"] = (
        "strength",
        limb("M50 40 L46 52")
        + limb("M46 52 L58 58 L60 54", GRAY, 5)
        + limb("M46 52 L40 60 L46 62", GRAY, 5)
        + limb("M49 43 L60 38", GRAY, 4)
        + limb("M49 43 L40 40", GRAY, 4)
        + head(53, 32)
        + stroke("M24 70 Q48 44 74 66", 2, PALETTE["red"][2])
        + stroke("M70 62 L74 66 L68 67", 2, PALETTE["red"][2])
        + ground(20, 80, 74)
        + stroke("M28 74 V70 M40 74 V70 M52 74 V70 M64 74 V70 M76 74 V70"),
    )
    out["vertical_jump"] = (
        "strength",
        shape("M66 20 H74 V76 H66 Z", T["red"])
        + stroke("M66 30 H70 M66 38 H70 M66 46 H70 M66 54 H70")
        + limb("M48 40 L47 54")
        + limb("M47 54 L44 64 L46 70 M47 54 L52 63 L52 69", GRAY, 5)
        + limb("M48 42 L58 28", GRAY, 4)
        + limb("M48 42 L40 48", GRAY, 4)
        + head(46, 32)
        + stroke("M58 26 L62 24", 2, PALETTE["red"][2])
        + ground(22, 80, 76),
    )
    out["sprint_20m"] = (
        "strength",
        limb("M44 38 L40 54")
        + limb("M40 54 L52 60 L50 72", GRAY, 5)
        + limb("M40 54 L30 60 L24 56", GRAY, 5)
        + limb("M43 42 L54 46", GRAY, 4)
        + limb("M43 42 L34 46", GRAY, 4)
        + head(47, 30)
        + stroke("M70 74 V40")
        + shape("M70 40 L82 44 L70 48 Z", T["red"])
        + stroke("M18 36 H30 M20 44 H30 M22 52 H30", 2, PALETTE["red"][2])
        + ground(20, 80, 74),
    )
    out["single_leg_hop"] = (
        "strength",
        limb("M44 36 L42 52")
        + limb("M42 52 L46 64", GRAY, 5)
        + limb("M42 52 L34 56 L30 52", GRAY, 5)
        + limb("M43 40 L52 46", GRAY, 4)
        + limb("M43 40 L36 46", GRAY, 4)
        + head(45, 28)
        + stroke("M50 68 Q62 50 74 68", 2, PALETTE["red"][2])
        + stroke("M70 65 L74 68 L69 70", 2, PALETTE["red"][2])
        + ground(22, 80, 74),
    )

    # --- Muscular endurance (orange)
    out["pushups"] = (
        "muscularEndurance",
        limb("M34 50 L70 60")
        + limb("M70 60 L80 66", GRAY, 5)
        + limb("M36 52 L36 66", GRAY, 4)
        + head(28, 46)
        + stroke("M26 30 L30 34 L26 38 M36 30 L40 34 L36 38 M46 30 L50 34 L46 38", 2, PALETTE["orange"][2])
        + ground(20, 84, 67),
    )

    # --- Mobility (teal)
    out["sit_reach"] = (
        "mobility",
        shape("M66 58 H78 V72 H66 Z", T["teal"])
        + stroke("M58 56 H82", 2)
        + stroke("M62 56 V53 M70 56 V53 M78 56 V53")
        + limb("M32 68 L44 50")
        + limb("M32 68 H62", GRAY, 5)
        + limb("M42 52 L58 54", GRAY, 4)
        + head(46, 42)
        + ground(22, 82, 72),
    )
    out["back_scratch"] = (
        "mobility",
        # a person seen from behind, one hand over the shoulder, one from below, meeting on the back
        limb("M50 40 V60")
        + limb("M50 60 L44 74 M50 60 L56 74", GRAY, 5)
        + limb("M44 42 L38 34 L48 30 L52 48", GRAY, 4)
        + limb("M56 44 L64 52 L56 54 L52 50", GRAY, 4)
        + head(50, 30)
        + stroke("M68 38 Q72 46 68 54", 2, PALETTE["teal"][2])
        + stroke("M66 51 L68 54 L71 52", 2, PALETTE["teal"][2]),
    )

    # --- Balance and coordination (purple)
    out["single_leg_stance"] = (
        "balance",
        limb("M50 38 V56")
        + limb("M50 56 V74", GRAY, 5)
        + limb("M50 56 L58 62 L52 66", GRAY, 5)
        + limb("M50 42 L34 46 M50 42 L66 46", GRAY, 4)
        + head(50, 30)
        + '<circle cx="74" cy="30" r="8" fill="#FFFFFF" stroke="#2D3748" stroke-width="2"/>'
        + stroke("M74 26 V30 L77 32")
        + ground(30, 70, 74),
    )
    out["anterior_reach"] = (
        "balance",
        limb("M50 36 L48 54")
        + limb("M48 54 V72", GRAY, 5)
        + limb("M48 54 L64 64 L76 66", GRAY, 5)
        + limb("M49 40 L36 46 M49 40 L40 32", GRAY, 4)
        + head(52, 28)
        + stroke("M62 74 H82 M70 70 L82 74 L70 78", 2, PALETTE["purple"][2])
        + ground(30, 56, 74),
    )
    out["ruler_drop"] = (
        "balance",
        shape("M44 18 H54 V58 H44 Z", T["purple"])
        + stroke("M44 26 H48 M44 34 H48 M44 42 H48 M44 50 H48")
        + shape("M36 60 Q36 54 42 54 H58 Q64 54 64 60 V66 Q64 72 58 72 H42 Q36 72 36 66 Z", GRAY)
        + stroke("M42 60 H58 M42 66 H58")
        + stroke("M30 22 V34 M24 28 V40 M70 22 V34 M76 28 V40", 2, PALETTE["purple"][2]),
    )
    out["agility_505"] = (
        "balance",
        limb("M42 38 L40 54")
        + limb("M40 54 L48 62 L46 72 M40 54 L32 62 L28 60", GRAY, 5)
        + limb("M41 42 L50 46 M41 42 L32 46", GRAY, 4)
        + head(44, 30)
        + stroke("M58 70 H72 Q80 70 80 62 Q80 54 72 54 H60", 2, PALETTE["purple"][2])
        + stroke("M64 50 L60 54 L64 58", 2, PALETTE["purple"][2])
        + shape("M22 74 L26 66 L30 74 Z", T["purple"])
        + ground(20, 82, 74),
    )

    # --- Body measurements (yellow)
    out["body_measurements"] = (
        "body",
        limb("M50 38 V58", GRAY, 12)
        + limb("M46 58 L44 74 M54 58 L56 74", GRAY, 5)
        + limb("M43 40 L38 56 M57 40 L62 56", GRAY, 4)
        + head(50, 28)
        + shape("M36 50 H70 V56 H36 Z", T["yellow"])
        + stroke("M42 50 V53 M48 50 V53 M54 50 V53 M60 50 V53 M66 50 V53")
        + ground(30, 70, 76),
    )
    out["circumferences"] = (
        "body",
        # a flexed arm: upper arm across, forearm up, a fist; a tape measure round the biceps
        limb("M24 62 H56", GRAY, 14)
        + limb("M58 60 L66 34", GRAY, 11)
        + head(67, 28, 7, GRAY)
        + stroke("M30 54 Q40 46 50 54")
        + shape("M38 52 H45 V72 H38 Z", T["yellow"])
        + stroke("M38 57 H41 M38 62 H41 M38 67 H41"),
    )
    return out


def dimension_icons() -> dict[str, tuple[str, str]]:
    """Dimension icons drawn here (the other seven come from the company as PNGs): code -> (colour, art)."""
    T = {k: v[3] for k, v in PALETTE.items()}
    return {
        # Recovery and lifestyle: a person asleep in bed under a crescent moon.
        "lifestyle": (
            "indigo",
            shape("M20 70 V52 M80 70 V60", GRAY)
            + shape("M20 60 H80 V68 H20 Z", T["indigo"])
            + shape("M26 52 Q26 47 32 47 H40 Q44 47 44 52 V56 H26 Z", "#FFFFFF")
            + head(36, 47, 5.5)
            + limb("M42 54 H74", GRAY, 7)
            + shape("M66 22 A10 10 0 1 0 74 38 A8 8 0 1 1 66 22 Z", "#FDE68A")
            + stroke("M48 30 H54 L48 36 H54 M56 22 H60 L56 26 H60", 2, PALETTE["indigo"][2])
            + stroke("M20 70 V74 M80 70 V74"),
        ),
    }


def activity_icons() -> dict[str, tuple[str, str]]:
    """The plan's activities that are not tests, in the same badge style: code -> (dimension, art)."""
    T = {k: v[3] for k, v in PALETTE.items()}
    return {
        "brisk_walk": (
            "cardio",
            limb("M50 38 L49 54")
            + limb("M49 54 L56 64 L58 74 M49 54 L44 64 L38 72", GRAY, 5)
            + limb("M50 42 L58 50 M50 42 L42 50", GRAY, 4)
            + head(51, 30)
            + stroke("M22 44 H32 M24 52 H32", 2, PALETTE["blue"][2])
            + ground(22, 80, 74),
        ),
        "steady_cardio": (
            "cardio",
            # a person cycling
            '<circle cx="34" cy="62" r="11" fill="#FFFFFF" stroke="#2D3748" stroke-width="2"/>'
            + '<circle cx="68" cy="62" r="11" fill="#FFFFFF" stroke="#2D3748" stroke-width="2"/>'
            + stroke("M34 62 L46 46 H62 L68 62 M46 46 L52 62 L62 46")
            + limb("M50 30 L46 46")
            + limb("M46 46 L54 52 L52 62", GRAY, 5)
            + limb("M49 34 L60 40", GRAY, 4)
            + head(53, 24),
        ),
        "intervals": (
            "cardio",
            # a sprinter and three bars of rising effort
            shape("M60 62 H66 V74 H60 Z", T["blue"])
            + shape("M68 52 H74 V74 H68 Z", T["blue"])
            + shape("M76 42 H82 V74 H76 Z", T["blue"])
            + limb("M38 36 L34 52")
            + limb("M34 52 L46 58 L44 70 M34 52 L26 60 L20 56", GRAY, 5)
            + limb("M37 40 L48 44 M37 40 L28 44", GRAY, 4)
            + head(41, 28)
            + ground(18, 84, 74),
        ),
        "sit_to_stand": (
            "strength",
            stroke("M26 74 V56 H44 M26 56 V40")
            + limb("M50 40 L48 54")
            + limb("M48 54 L58 58 L58 74", GRAY, 5)
            + limb("M49 44 L62 46", GRAY, 4)
            + head(51, 32)
            + stroke("M70 64 V44 M65 49 L70 44 L75 49", 2.5, PALETTE["red"][2])
            + ground(22, 80, 74),
        ),
        "balance_hold": (
            "balance",
            limb("M50 36 V54")
            + limb("M50 54 V74", GRAY, 5)
            + limb("M50 54 L64 56 L66 48", GRAY, 5)
            + limb("M50 40 L36 32 M50 40 L64 32", GRAY, 4)
            + head(50, 28)
            + stroke("M24 52 Q20 58 24 64 M76 52 Q80 58 76 64", 2, PALETTE["purple"][2])
            + ground(32, 68, 74),
        ),
        "mobility_flow": (
            "mobility",
            # a side stretch
            limb("M50 44 L48 58")
            + limb("M48 58 L38 74 M48 58 L60 74", GRAY, 5)
            + limb("M50 46 L58 32 L52 22", GRAY, 4)
            + limb("M50 46 L40 52", GRAY, 4)
            + head(46, 36)
            + stroke("M66 30 Q74 40 68 52", 2, PALETTE["teal"][2])
            + stroke("M66 48 L68 52 L72 49", 2, PALETTE["teal"][2])
            + ground(26, 74, 74),
        ),
        "daily_steps": (
            "body",
            # a running shoe on a dashed path that leads to a waymark flag
            stroke("M22 74 Q40 64 56 66 T74 56", 2.5, PALETTE["yellow"][2])
            + shape("M22 56 Q22 44 30 42 L36 46 Q40 48 44 46 Q56 50 60 56 Q62 62 56 62 H24 Q22 62 22 56 Z", T["yellow"])
            + stroke("M22 62 H58", 2)
            + stroke("M32 46 L34 50 M37 47 L39 51")
            + stroke("M74 56 V30")
            + shape("M74 30 L84 34 L74 38 Z", "#FFFFFF"),
        ),
        "wind_down": (
            "lifestyle",
            # a person resting on a pillow, a crescent moon
            shape("M20 70 V52 M80 70 V60", GRAY)
            + shape("M20 60 H80 V68 H20 Z", T["indigo"])
            + shape("M26 52 Q26 47 32 47 H40 Q44 47 44 52 V56 H26 Z", "#FFFFFF")
            + head(36, 47, 5.5)
            + limb("M42 54 H74", GRAY, 7)
            + shape("M66 22 A10 10 0 1 0 74 38 A8 8 0 1 1 66 22 Z", "#FDE68A")
            + stroke("M20 70 V74 M80 70 V74"),
        ),
    }


def brand_icons() -> dict[str, tuple[str, str]]:
    """The logo and the welcome page's promise icons, in the same badge style: code -> (colour, art)."""
    T = {k: v[3] for k, v in PALETTE.items()}
    return {
        # The Kinetra mark: a person striding up a hill towards a waymark flag.
        "logo": (
            "forest",
            shape("M18 74 L76 48 Q82 46 82 52 V74 Z", T["forest"])
            + stroke("M74 51 V28")
            + shape("M74 28 L86 33 L74 38 Z", "#FFFFFF")
            + limb("M47 36 L43 52")
            + limb("M43 52 L53 56 L56 61", GRAY, 5)
            + limb("M43 52 L35 60 L29 66", GRAY, 5)
            + limb("M46 40 L55 45 L60 41", GRAY, 4)
            + limb("M46 40 L38 44 L34 50", GRAY, 4)
            + head(50, 28),
        ),
        # Measured, not guessed: a clipboard of ticked results and a stopwatch.
        "measured": (
            "blue",
            shape("M28 26 H62 V76 H28 Z", "#FFFFFF")
            + shape("M38 21 H52 V30 H38 Z", T["blue"])
            + stroke("M34 40 L37 43 L42 37 M47 40 H56")
            + stroke("M34 52 L37 55 L42 49 M47 52 H56")
            + stroke("M34 64 L37 67 L42 61 M47 64 H52")
            + '<circle cx="68" cy="62" r="12" fill="#FFFFFF" stroke="#2D3748" stroke-width="2"/>'
            + stroke("M68 55 V62 L72 65")
            + stroke("M65 47 H71 M68 47 V50"),
        ),
        # You vs. you: yesterday's self (pale, smaller) and today's self a step further, arms up.
        "you": (
            "purple",
            limb("M34 47 V60", "#FFFFFF", 8)
            + limb("M32 60 L31 72 M36 60 L37 72", "#FFFFFF", 4)
            + head(34, 39, 4.5, "#FFFFFF")
            + limb("M62 38 V56")
            + limb("M62 56 L57 72 M62 56 L67 72", GRAY, 5)
            + limb("M62 41 L54 30 M62 41 L70 30", GRAY, 4)
            + head(62, 30, 5.5, T["purple"])
            + stroke("M36 30 Q42 18 50 22", 2.5, PALETTE["purple"][2])
            + stroke("M45 19 L50 22 L46 26", 2.5, PALETTE["purple"][2])
            + ground(22, 80, 74),
        ),
        # Safety first: a shield with a heart and a calm pulse.
        "safety": (
            "green",
            shape("M50 20 L72 28 V48 Q72 66 50 78 Q28 66 28 48 V28 Z", T["green"])
            + heart(50, 34, 22, "#FFFFFF")
            + stroke("M34 58 H42 L45 53 L49 63 L52 58 H66", 2),
        ),
        # Forgot password: a padlock and the key that opens it.
        "recover": (
            "indigo",
            stroke("M32 46 V36 Q32 24 44 24 Q56 24 56 36 V46", 5)
            + stroke("M32 46 V36 Q32 24 44 24 Q56 24 56 36 V46", 2, GRAY)
            + shape("M26 46 H62 V74 H26 Z", T["indigo"])
            + '<circle cx="44" cy="57" r="4" fill="#2D3748"/>'
            + stroke("M44 60 V66", 3)
            + '<circle cx="70" cy="42" r="7" fill="#FDE68A" stroke="#2D3748" stroke-width="2"/>'
            + shape("M68 49 H72 V70 L70 72 L68 70 Z", "#FDE68A")
            + stroke("M72 60 H76 M72 65 H75"),
        ),
        # Verify your email: an envelope with a tick.
        "email": (
            "blue",
            shape("M22 34 H70 V70 H22 Z", "#FFFFFF")
            + stroke("M22 34 L46 54 L70 34")
            + stroke("M22 70 L40 50 M70 70 L52 50")
            + '<circle cx="70" cy="66" r="11" fill="#86EFAC" stroke="#2D3748" stroke-width="2"/>'
            + stroke("M65 66 L69 70 L76 62", 2.5),
        ),
    }


def main() -> None:
    assets = ROOT / "assets" / "tests"
    assets.mkdir(parents=True, exist_ok=True)
    lines = [
        "/* Generated by scripts/build-test-icons.py: do not edit by hand. */",
        "/** One SVG per physical test, in the company's badge style; colour = the test's dimension. */",
        "export const TEST_ICON_SVG: Record<string, string> = {",
    ]
    for code, (dimension, art) in icons().items():
        svg = badge(DIMENSION_COLOUR[dimension], art, code)
        (assets / f"{code}.svg").write_text(svg + "\n", encoding="utf-8", newline="\n")
        lines.append(f"  {code}: {svg!r},".replace("\\'", "'"))
    lines.append("};")
    lines.append("")
    lines.append("/** Dimension icons drawn in the same style (the other dimensions use the company's PNGs). */")
    lines.append("export const DIMENSION_ICON_SVG: Record<string, string> = {")
    dims = ROOT / "assets" / "dimensions"
    for code, (colour, art) in dimension_icons().items():
        svg = badge(colour, art, code)
        (dims / f"{code}.svg").write_text(svg + "\n", encoding="utf-8", newline="\n")
        lines.append(f"  {code}: {svg!r},".replace("\\'", "'"))
    lines.append("};")
    lines.append("")
    lines.append("/** The plan's activities that are not tests, in the same badge style; colour = dimension. */")
    lines.append("export const ACTIVITY_ICON_SVG: Record<string, string> = {")
    acts = ROOT / "assets" / "activities"
    acts.mkdir(parents=True, exist_ok=True)
    for code, (dimension, art) in activity_icons().items():
        colour = "indigo" if dimension == "lifestyle" else DIMENSION_COLOUR[dimension]
        svg = badge(colour, art, code)
        (acts / f"{code}.svg").write_text(svg + "\n", encoding="utf-8", newline="\n")
        lines.append(f"  {code}: {svg!r},".replace("\\'", "'"))
    lines.append("};")
    lines.append("")
    lines.append("/** The logo and the welcome page's promise icons, in the same badge style. */")
    lines.append("export const BRAND_ICON_SVG: Record<string, string> = {")
    brand = ROOT / "assets" / "brand"
    brand.mkdir(parents=True, exist_ok=True)
    for code, (colour, art) in brand_icons().items():
        svg = badge(colour, art, code)
        (brand / f"{code}.svg").write_text(svg + "\n", encoding="utf-8", newline="\n")
        lines.append(f"  {code}: {svg!r},".replace("\\'", "'"))
    lines.append("};")
    out = ROOT / "src" / "components" / "brand" / "testIcons.generated.ts"
    out.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(f"{len(icons())} icons written")


if __name__ == "__main__":
    main()
