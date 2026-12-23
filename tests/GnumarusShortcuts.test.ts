import { describe, expect, test } from "vitest";
import {
  GNUMARUS_DEFAULT_SHORTCUTS,
  applyShortcutPreset,
  findShortcutConflicts,
  normalizeShortcutKey,
  parseShortcutStore,
  resolveEffectiveShortcuts,
  shortcutMatchesEvent,
  shortcutToString,
  type GnumarusShortcutKeyboard,
} from "../src/settings/GnumarusShortcuts";

function kb(partial: Partial<GnumarusShortcutKeyboard> & { key: string }): GnumarusShortcutKeyboard {
  return {
    ctrl: partial.ctrl ?? false,
    alt: partial.alt ?? false,
    shift: partial.shift ?? false,
    super: partial.super ?? false,
    space: partial.space ?? false,
    key: partial.key,
  };
}

function keyEvent(init: Partial<KeyboardEvent> & { key: string; code?: string }): KeyboardEvent {
  return {
    key: init.key,
    code: init.code ?? "",
    ctrlKey: init.ctrlKey ?? false,
    altKey: init.altKey ?? false,
    shiftKey: init.shiftKey ?? false,
    metaKey: init.metaKey ?? false,
  } as KeyboardEvent;
}

describe("GnumarusShortcuts", () => {
  test("factory defaults have no conflicts", () => {
    const effective = resolveEffectiveShortcuts({});
    const conflicts = findShortcutConflicts(effective);
    expect([...conflicts]).toEqual([]);
  });

  test("duplicate keyboards conflict unless overlap-allowed", () => {
    const effective = resolveEffectiveShortcuts({
      "tool-brush": kb({ key: "b" }),
      "tool-bucket": kb({ key: "b" }),
    });
    const conflicts = findShortcutConflicts(effective);
    expect(conflicts.has("tool-brush")).toBe(true);
    expect(conflicts.has("tool-bucket")).toBe(true);
  });

  test("unbound entries never conflict", () => {
    const effective = resolveEffectiveShortcuts({
      "file-new": kb({ key: "" }),
      "file-open": kb({ key: "" }),
    });
    expect([...findShortcutConflicts(effective)]).toEqual([]);
  });

  test("new/open project avoid browser-reserved Ctrl+N and Ctrl+O", () => {
    const byId = new Map(GNUMARUS_DEFAULT_SHORTCUTS.map((entry) => [entry.id, entry.keyboard]));
    expect(byId.get("file-new")).toMatchObject({ key: "n", ctrl: true, alt: true });
    expect(byId.get("file-open")).toMatchObject({ key: "o", ctrl: true, alt: true });
    expect(byId.get("edit-quick-search")).toMatchObject({ key: "k", ctrl: true });
    const effective = resolveEffectiveShortcuts({});
    expect(effective["file-new"]?.keyboard).toMatchObject({ key: "n", ctrl: true, alt: true });
    expect(effective["file-open"]?.keyboard).toMatchObject({ key: "o", ctrl: true, alt: true });
    expect(effective["edit-quick-search"]?.keyboard).toMatchObject({ key: "k", ctrl: true });
    expect([...findShortcutConflicts(effective)]).toEqual([]);
  });

  test("export shortcuts are Ctrl+Shift+E and Ctrl+Alt+Shift+E without conflicts", () => {
    const byId = new Map(GNUMARUS_DEFAULT_SHORTCUTS.map((entry) => [entry.id, entry.keyboard]));
    expect(byId.get("file-export")).toMatchObject({
      key: "e",
      ctrl: true,
      alt: false,
      shift: true,
    });
    expect(byId.get("repeat-last-export")).toMatchObject({
      key: "e",
      ctrl: true,
      alt: true,
      shift: true,
    });
    const effective = resolveEffectiveShortcuts({});
    expect(effective["file-export"]?.keyboard).toMatchObject({ key: "e", ctrl: true, shift: true });
    expect(effective["repeat-last-export"]?.keyboard).toMatchObject({
      key: "e",
      ctrl: true,
      alt: true,
      shift: true,
    });
    expect([...findShortcutConflicts(effective)]).toEqual([]);
  });

  test("layer above/below default to plain ArrowUp and ArrowDown", () => {
    const byId = new Map(GNUMARUS_DEFAULT_SHORTCUTS.map((entry) => [entry.id, entry.keyboard]));
    expect(byId.get("layer-above")).toMatchObject({ key: "ArrowUp", ctrl: false, alt: false, shift: false });
    expect(byId.get("layer-below")).toMatchObject({ key: "ArrowDown", ctrl: false, alt: false, shift: false });
    const effective = resolveEffectiveShortcuts({});
    expect(effective["layer-above"]?.keyboard).toMatchObject({ key: "ArrowUp" });
    expect(effective["layer-below"]?.keyboard).toMatchObject({ key: "ArrowDown" });
    expect([...findShortcutConflicts(effective)]).toEqual([]);
  });

  test("factory defaults contain no browser-reserved chords (see FORBIDEN_KEYBOARD_SHORTCUTS.md)", () => {
    // Hard-reserved in Chromium (N/T/W/Shift-variants/Tab/Shift+Q) or
    // Firefox (N/T/W, Shift+P private, Shift+Q quit) or Safari (N/W/T/Q/R/L/O/E).
    const forbidden: Array<[string, { ctrl?: boolean; alt?: boolean; shift?: boolean; super?: boolean }]> = [
      ["n", { ctrl: true }],
      ["t", { ctrl: true }],
      ["w", { ctrl: true }],
      ["q", { ctrl: true, shift: true }],
      ["p", { ctrl: true, shift: true }],
      ["n", { ctrl: true, shift: true }],
      ["t", { ctrl: true, shift: true }],
      ["w", { ctrl: true, shift: true }],
      ["Tab", { ctrl: true }],
      ["o", { ctrl: true }],
    ];
    const lowerKey = (key: string): string => (key.length === 1 ? key.toLowerCase() : key);
    const isForbidden = (kb: GnumarusShortcutKeyboard): boolean => {
      // Alt modifiers are checked exactly; Ctrl also matches Cmd (super) for the audit.
      const ctrlish = kb.ctrl || kb.super;
      return forbidden.some(
        ([key, mods]) =>
          lowerKey(key) === lowerKey(kb.key) &&
          (mods.ctrl ?? false) === ctrlish &&
          (mods.alt ?? false) === kb.alt &&
          (mods.shift ?? false) === kb.shift &&
          (mods.super ?? false) === false,
      );
    };
    const offenders = GNUMARUS_DEFAULT_SHORTCUTS.filter(
      (def) =>
        (def.keyboard.key !== "" || def.keyboard.ctrl || def.keyboard.alt || def.keyboard.shift || def.keyboard.super || def.keyboard.space || def.mouse !== "") &&
        isForbidden(def.keyboard),
    ).map((def) => def.id);
    expect(offenders).toEqual([]);
  });

  test("display strings match the requested examples", () => {
    expect(shortcutToString(kb({ key: "f" }), "")).toBe("F");
    expect(
      shortcutToString(kb({ key: "r", ctrl: true, alt: true, shift: true, super: true, space: true }), ""),
    ).toBe("ctrl+alt+shift+super+space+R");
    expect(shortcutToString(kb({ key: "", shift: true, space: true }), "left-drag")).toBe(
      "shift+space+left-drag",
    );
  });

  test("matcher respects ctrl/cmd parity and space", () => {
    expect(shortcutMatchesEvent(keyEvent({ key: "s", ctrlKey: true }), false, kb({ key: "s", ctrl: true }))).toBe(true);
    expect(shortcutMatchesEvent(keyEvent({ key: "s", metaKey: true }), false, kb({ key: "s", ctrl: true }))).toBe(true);
    expect(shortcutMatchesEvent(keyEvent({ key: "s" }), false, kb({ key: "s", ctrl: true }))).toBe(false);
    expect(shortcutMatchesEvent(keyEvent({ key: "m", shiftKey: true }), false, kb({ key: "m", shift: true }))).toBe(true);
    expect(shortcutMatchesEvent(keyEvent({ key: "m" }), false, kb({ key: "m", shift: true }))).toBe(false);
  });

  test("normalize accepts Return/Esc aliases", () => {
    expect(normalizeShortcutKey("Return")).toBe("Enter");
    expect(normalizeShortcutKey("esc")).toBe("Escape");
    expect(normalizeShortcutKey("F")).toBe("f");
  });

  test("all presets resolve without crashing", () => {
    for (const preset of [
      "gnumarus",
      "photoshop",
      "krita",
      "gimp",
      "mypaint",
      "aseprite",
      "procreate",
      "medibang",
      "ibis",
      "sai",
      "firealpaca",
    ] as const) {
      const overrides = applyShortcutPreset(preset);
      const effective = resolveEffectiveShortcuts(overrides);
      expect(Object.keys(effective).length).toBeGreaterThan(50);
    }
  });

  test("defaults define every documented id once", () => {
    const ids = GNUMARUS_DEFAULT_SHORTCUTS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("pre-rename tool-pencil overrides migrate to tool-brush", () => {
    const store = parseShortcutStore(
      JSON.stringify({ preset: "gnumarus", overrides: { "tool-pencil": kb({ key: "x" }) } }),
    );
    expect(store.overrides["tool-brush"]).toEqual(kb({ key: "x" }));
    expect("tool-pencil" in store.overrides).toBe(false);
  });

  test("play/stop animation defaults to Ctrl+Return", () => {
    const byId = new Map(GNUMARUS_DEFAULT_SHORTCUTS.map((entry) => [entry.id, entry]));
    const def = byId.get("action-play-stop-animation");
    expect(def).toBeDefined();
    // Plain Return/Enter already commits floating selections and polylasso
    // paths, so transport takes the Ctrl modifier (free in every preset).
    expect(def?.keyboard.key).toBe("Enter");
    expect(def?.keyboard.ctrl).toBe(true);
    expect(def?.keyboard.alt).toBe(false);
    expect(def?.keyboard.shift).toBe(false);
    const conflicts = findShortcutConflicts(resolveEffectiveShortcuts({}));
    expect([...conflicts]).not.toContain("action-play-stop-animation");
  });

  test("toggle last brush preset defaults to Z and loupe moves to Shift+Z", () => {
    const byId = new Map(GNUMARUS_DEFAULT_SHORTCUTS.map((entry) => [entry.id, entry]));
    const toggle = byId.get("action-toggle-last-brush-preset");
    expect(toggle).toBeDefined();
    expect(toggle?.keyboard).toEqual(kb({ key: "z" }));
    const loupe = byId.get("tool-loupe");
    expect(loupe).toBeDefined();
    expect(loupe?.keyboard).toEqual(kb({ key: "z", shift: true }));
    const conflicts = findShortcutConflicts(resolveEffectiveShortcuts({}));
    expect([...conflicts]).toEqual([]);
    // Plain Z fires the preset toggle; Shift+Z fires the loupe, not both.
    expect(shortcutMatchesEvent(keyEvent({ key: "z" }), false, kb({ key: "z" }))).toBe(true);
    expect(shortcutMatchesEvent(keyEvent({ key: "z", shiftKey: true, code: "KeyZ" }), false, kb({ key: "z" }))).toBe(false);
    expect(shortcutMatchesEvent(keyEvent({ key: "Z", shiftKey: true, code: "KeyZ" }), false, kb({ key: "z", shift: true }))).toBe(true);
    expect(shortcutMatchesEvent(keyEvent({ key: "z" }), false, kb({ key: "z", shift: true }))).toBe(false);
  });

  test("toggle layer visibility defaults to Ctrl+Shift+L", () => {
    const byId = new Map(GNUMARUS_DEFAULT_SHORTCUTS.map((entry) => [entry.id, entry]));
    const def = byId.get("action-toggle-layer-visibility");
    expect(def).toBeDefined();
    expect(def?.keyboard).toEqual(kb({ key: "l", ctrl: true, shift: true }));
    const conflicts = findShortcutConflicts(resolveEffectiveShortcuts({}));
    expect([...conflicts]).not.toContain("action-toggle-layer-visibility");
  });

  test("paste special defaults to Ctrl+Shift+V", () => {
    const byId = new Map(GNUMARUS_DEFAULT_SHORTCUTS.map((entry) => [entry.id, entry]));
    const def = byId.get("edit-paste-special");
    expect(def).toBeDefined();
    expect(def?.keyboard).toEqual(kb({ key: "v", ctrl: true, shift: true }));
    const conflicts = findShortcutConflicts(resolveEffectiveShortcuts({}));
    expect([...conflicts]).not.toContain("edit-paste-special");
  });

  test("select all defaults to Ctrl+A", () => {
    const byId = new Map(GNUMARUS_DEFAULT_SHORTCUTS.map((entry) => [entry.id, entry]));
    const def = byId.get("action-select-all");
    expect(def).toBeDefined();
    expect(def?.keyboard).toEqual(kb({ key: "a", ctrl: true }));
    const conflicts = findShortcutConflicts(resolveEffectiveShortcuts({}));
    expect([...conflicts]).not.toContain("action-select-all");
  });

  test("invert selection defaults to Ctrl+Shift+I", () => {
    const byId = new Map(GNUMARUS_DEFAULT_SHORTCUTS.map((entry) => [entry.id, entry]));
    const def = byId.get("action-invert-selection");
    expect(def).toBeDefined();
    expect(def?.keyboard).toEqual(kb({ key: "i", ctrl: true, shift: true }));
    const conflicts = findShortcutConflicts(resolveEffectiveShortcuts({}));
    expect([...conflicts]).not.toContain("action-invert-selection");
  });
});
