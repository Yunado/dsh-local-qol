window.__ModuleLoader__.load({
  id: "dsh-local-qol",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client-entry.js
var client_entry_exports = {};
__export(client_entry_exports, {
  apply: () => apply,
  inject: () => inject,
  name: () => name,
  toDraft: () => toDraft
});
module.exports = __toCommonJS(client_entry_exports);

// src/client.css
var client_default = "/*\n * Local LLM settings tab \u2014 the DSH Models settings-page recipe.\n *\n * Mirrors ui-settings-models/ModelsSection.module.css (section 24px gap,\n * title 16/24 500, intro 14/22 tertiary, header gap 4, editor surface on\n * --dsw-alias-bg-module-platform at radius-lg with 14/16 padding and 14px\n * row gap, field labels 12/18 500 secondary, hints 12/18 tertiary, and a\n * FoldSection-style Advanced fold using a 13/20 500 title and a chevron).\n * Inputs, Switch and Button ride the shared ui-primitives atoms.\n */\n\n.qol {\n  display: flex;\n  flex-direction: column;\n  gap: 24px;\n  box-sizing: border-box;\n  width: 100%;\n  max-width: 720px;\n  padding-right: 12px;\n  padding-bottom: 12px;\n  color: var(--dsw-alias-label-primary);\n}\n\n.qol-headGroup {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n}\n\n.qol-title {\n  margin: 0;\n  font-size: 16px;\n  line-height: 24px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n}\n\n.qol-intro {\n  margin: 0;\n  font-size: 14px;\n  line-height: 22px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.qol-statusRow {\n  display: flex;\n  align-items: flex-start;\n  gap: 8px;\n  font-size: 13px;\n  line-height: 20px;\n}\n\n.qol-statusDot {\n  flex: none;\n  margin-top: 4px;\n}\n\n/* Provider editor surface (ModelsSection .editor): module fill on the panel,\n   radius-lg, 14px top/bottom + 16px inline padding, 14px field rhythm. */\n.qol-editor {\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n  min-width: 0;\n  padding: 14px 16px;\n  border: 0;\n  border-radius: var(--dsw-radius-lg);\n  background: var(--dsw-alias-bg-module-platform);\n}\n\n.qol-field {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  min-width: 0;\n}\n\n.qol-fieldHead {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  min-height: 18px;\n}\n\n/* Models-editor helpButton: 16px outlined circle, tertiary glyph. */\n.qol-help {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 16px;\n  height: 16px;\n  padding: 0;\n  margin: 0;\n  box-sizing: border-box;\n  border: 0.5px solid var(--dsw-alias-border-l3);\n  border-radius: 50%;\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary);\n  font: inherit;\n  font-size: 11px;\n  line-height: 15px;\n  cursor: help;\n  user-select: none;\n}\n\n.qol-help:hover {\n  color: var(--dsw-alias-label-primary);\n  border-color: var(--dsw-alias-label-tertiary);\n}\n\n/* Models-editor field label: 12/18 medium secondary (not the General\n   preferences 14px primary row title). */\n.qol-fieldLabel {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  font-size: 12px;\n  line-height: 18px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.qol-hint {\n  margin: 0;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.qol-triggerAuto,\n.qol-triggerManual {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  min-width: 0;\n}\n\n.qol-triggerStatusRow {\n  display: flex;\n  align-items: baseline;\n  justify-content: space-between;\n  flex-wrap: wrap;\n  gap: 4px 12px;\n  min-width: 0;\n}\n\n.qol-triggerStatusText {\n  font-size: 13px;\n  line-height: 20px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n  font-variant-numeric: tabular-nums;\n}\n\n.qol-triggerMaxNote {\n  flex: none;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-tertiary);\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n}\n\n.qol-triggerAuto > .qol-warning,\n.qol-triggerManual > .qol-warning {\n  margin: 0;\n}\n\n.qol-error {\n  margin: 0;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.qol-warning {\n  margin: -6px 0 0;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-state-warn-primary);\n}\n\n/* The shared Input's wrapper is inline-flex (content-sized); force it to the\n   field width so two-column grids size by track, not intrinsic size. */\n.qol-input {\n  width: 100%;\n  max-width: 100%;\n  /* The official Input atom is content-box; width 100% would add its 8px\n     inline padding and hairline border on top, overflowing the right edge\n     and collapsing the card's right inset. Border-box keeps left/right\n     insets identical and the two-column tracks aligned. */\n  box-sizing: border-box;\n}\n\n.qol-selectWrap {\n  position: relative;\n  display: flex;\n  align-items: center;\n  width: 100%;\n  min-width: 0;\n}\n\n.qol-select {\n  appearance: none;\n  -webkit-appearance: none;\n  width: 100%;\n  max-width: 100%;\n  height: 32px;\n  box-sizing: border-box;\n  padding: 0 30px 0 8px;\n  border: 0.5px solid var(--dsw-alias-border-l4);\n  border-radius: var(--dsw-radius-md);\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-primary);\n  font-family: inherit;\n  font-size: 14px;\n  line-height: 22px;\n  cursor: pointer;\n  text-overflow: ellipsis;\n}\n\n.qol-select:focus,\n.qol-select:focus-visible {\n  outline: none;\n  border-color: var(--dsw-alias-state-business-primary);\n}\n\n.qol-select option {\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-primary);\n}\n\n.qol-selectChevron {\n  position: absolute;\n  right: 10px;\n  top: 50%;\n  display: inline-flex;\n  width: 12px;\n  height: 12px;\n  align-items: center;\n  justify-content: center;\n  transform: translateY(-50%);\n  font-size: 10px;\n  line-height: 1;\n  color: var(--dsw-alias-label-tertiary);\n  pointer-events: none;\n}\n\n.qol-row2 {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  align-items: start;\n  gap: 12px;\n}\n\n@media (max-width: 560px) {\n  .qol-row2 {\n    grid-template-columns: minmax(0, 1fr);\n  }\n}\n\n.qol-switchHead {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  width: 100%;\n  gap: 8px;\n  min-height: 32px;\n}\n\n.qol-switchHeadLeft {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n}\n\n.qol-switchLabel {\n  font-size: 12px;\n  line-height: 18px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.qol-slider {\n  width: 100%;\n  height: 22px;\n  accent-color: currentColor;\n  background: transparent;\n  border: none;\n}\n\n/* FoldSection pattern: 12px top padding + hairline, 13/20 medium primary\n   heading with the chevron immediately beside it, body gap 12. */\n.qol-fold {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  padding-top: 12px;\n  border-top: 0.5px solid var(--dsw-alias-border-l2);\n}\n\n.qol-foldHead {\n  display: inline-flex;\n  align-items: center;\n  gap: 2px;\n  min-height: 28px;\n  padding: 2px 2px 2px 0;\n  list-style: none;\n  cursor: pointer;\n  font-size: 13px;\n  line-height: 20px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n  user-select: none;\n}\n\n.qol-foldHead::-webkit-details-marker {\n  display: none;\n}\n\n.qol-foldHead::marker {\n  display: none;\n  content: '';\n}\n\n.qol-chevron {\n  display: inline-flex;\n  width: 16px;\n  height: 16px;\n  align-items: center;\n  justify-content: center;\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-tertiary);\n  transition: transform 0.12s ease;\n}\n\n.qol-fold[open] > .qol-foldHead .qol-chevron {\n  transform: rotate(90deg);\n}\n\n.qol-reviewField {\n  padding-top: 10px;\n  border-top: 0.5px solid var(--dsw-alias-border-l2);\n  /* scrollIntoView(nearest) leaves room above the sticky Save/Cancel footer. */\n  scroll-margin-bottom: 72px;\n}\n\n.qol-reviewBody {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  min-width: 0;\n}\n\n.qol-subsection {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  min-width: 0;\n  padding-top: 10px;\n  border-top: 0.5px solid var(--dsw-alias-border-l2);\n}\n\n.qol-subsectionTitle {\n  font-size: 13px;\n  line-height: 20px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n}\n\n.qol-row4 {\n  display: grid;\n  grid-template-columns: repeat(4, minmax(0, 1fr));\n  align-items: start;\n  gap: 12px;\n}\n\n@media (max-width: 560px) {\n  .qol-row4 {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n}\n\n/* Effort mapping reuses the Thinking budgets Field grid (same labels, same\n   track widths, same full-width inputs); the switch's ? help carries the\n   semantics, so the map grid adds no paragraph or cell-level chrome. */\n.qol-mapAuto {\n  margin: 0;\n}\n\n.qol-foldBody {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n}\n\n.qol-footer {\n  position: sticky;\n  bottom: 0;\n  z-index: 2;\n  display: flex;\n  flex-flow: row wrap;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 8px 12px;\n  margin: 0 -16px -14px;\n  padding: 12px 16px;\n  border-top: 0.5px solid var(--dsw-alias-border-l2);\n  border-radius: 0 0 var(--dsw-radius-lg) var(--dsw-radius-lg);\n  background: var(--dsw-alias-bg-module-platform);\n}\n\n/* Profile list, following the Models page's row vocabulary: title/tag/meta\n   on the left, compact text actions on the right, dashed add entry below. */\n.qol-notice {\n  margin: 0;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-state-success-primary);\n}\n\n.qol-profileList {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  min-width: 0;\n}\n\n.qol-profileCard {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  min-width: 0;\n  padding: 12px 14px;\n  border: 0.5px solid var(--dsw-alias-settings-card-stroke);\n  border-radius: var(--dsw-radius-lg);\n  background: transparent;\n}\n\n.qol-profileRow {\n  display: flex;\n  align-items: flex-start;\n  justify-content: space-between;\n  gap: 12px;\n  min-width: 0;\n}\n\n.qol-profileInfo {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  min-width: 0;\n}\n\n.qol-profileHead {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex-wrap: wrap;\n  min-width: 0;\n}\n\n.qol-profileName {\n  font-size: 14px;\n  line-height: 22px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n  overflow-wrap: anywhere;\n}\n\n.qol-profileTag {\n  display: inline-flex;\n  align-items: center;\n  padding: 1px 7px;\n  border: 0.5px solid var(--dsw-alias-border-l2);\n  border-radius: 999px;\n  font-size: 11px;\n  line-height: 16px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.qol-profileMeta {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-tertiary);\n  overflow-wrap: anywhere;\n}\n\n.qol-profileActions {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  flex-shrink: 0;\n}\n\n/* Models-page row controls: compact 28px outlined Edit / text-danger Delete. */\n.qol-rowButton {\n  box-sizing: border-box;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  height: 28px;\n  padding: 0 10px;\n  border: 0;\n  border-radius: var(--dsw-radius-sm);\n  background: transparent;\n  font: inherit;\n  font-size: 12px;\n  line-height: 18px;\n  cursor: pointer;\n}\n\n.qol-rowSecondary {\n  border: 0.5px solid var(--dsw-alias-border-l3);\n  color: var(--dsw-alias-label-primary);\n}\n\n.qol-rowDanger {\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.qol-rowButton:disabled {\n  cursor: default;\n  opacity: 0.4;\n}\n\n@media (hover: hover) {\n  .qol-rowSecondary:hover:not(:disabled) {\n    background: var(--dsw-alias-interactive-bg-hover-solid);\n  }\n\n  .qol-rowDanger:hover:not(:disabled) {\n    background: var(--dsw-alias-interactive-bg-hover-danger);\n  }\n}\n\n.qol-rowButton:focus-visible {\n  outline: none;\n  box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n}\n\n.qol-confirmRow {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  padding-top: 10px;\n  border-top: 0.5px solid var(--dsw-alias-border-l2);\n}\n\n.qol-confirmText {\n  min-width: 0;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.qol-confirmActions {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  flex-shrink: 0;\n}\n\n.qol-addRow {\n  display: flex;\n  min-width: 0;\n}\n\n.qol-addButton {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 100%;\n  min-height: 38px;\n  padding: 0 12px;\n  border: 0.5px dashed var(--dsw-alias-border-l3);\n  border-radius: var(--dsw-radius-lg);\n  background: transparent;\n  font: inherit;\n  font-size: 13px;\n  line-height: 20px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-secondary);\n  cursor: pointer;\n}\n\n.qol-addButton:hover {\n  border-color: var(--dsw-alias-label-tertiary);\n  color: var(--dsw-alias-label-primary);\n}\n\n@media (max-width: 560px) {\n  .qol-confirmRow {\n    flex-wrap: wrap;\n  }\n}\n";

// src/client.js
var React = __toESM(require("react"), 1);
var import_client = require("@deepseek-ai/dsh-client-ui-primitives/client");

// src/trigger.js
var TEXT_RESERVE_TOKENS = 8192;
var WALL_GUARD_MIN_TOKENS = 1024;
var WALL_GUARD_FALLBACK_TOKENS = 1e4;
var AUTO_RESERVE_SHARE = 0.15;
var AUTO_SMALL_RESERVE_SHARE = 0.25;
var AUTO_RESERVE_FLOOR_TOKENS = 16384;
function wallGuardTokens(windowTokens, outputTokens) {
  if (!Number.isInteger(windowTokens) || windowTokens <= 0 || !Number.isInteger(outputTokens) || outputTokens < 0 || windowTokens <= outputTokens) {
    return WALL_GUARD_FALLBACK_TOKENS;
  }
  const room = Math.min(
    Math.floor(outputTokens / 4),
    Math.floor((windowTokens - outputTokens) / 4)
  );
  return Math.max(WALL_GUARD_MIN_TOKENS, room);
}
function autoCompactTriggerTokens(windowTokens, outputTokens) {
  const guardTokens = wallGuardTokens(windowTokens, outputTokens);
  const reserveShareTokens = Math.ceil(windowTokens * AUTO_RESERVE_SHARE);
  const reserveFloorTokens = Math.min(AUTO_RESERVE_FLOOR_TOKENS, Math.ceil(windowTokens * AUTO_SMALL_RESERVE_SHARE));
  const reserveTokens = Math.max(reserveShareTokens, reserveFloorTokens, outputTokens + guardTokens);
  const safeMaxTokens = windowTokens - outputTokens - guardTokens;
  const triggerTokens = windowTokens - reserveTokens;
  return {
    guardTokens,
    reserveTokens,
    reserveShareTokens,
    reserveFloorTokens,
    safeMaxTokens,
    triggerTokens
  };
}
function legacyCompactTriggerTokens(windowTokens, outputTokens, pct) {
  if (!Number.isInteger(windowTokens) || windowTokens <= 0 || !Number.isInteger(outputTokens) || outputTokens < 0 || windowTokens <= outputTokens || !Number.isInteger(pct) || pct < 50 || pct > 99) {
    return void 0;
  }
  const guardTokens = wallGuardTokens(windowTokens, outputTokens);
  const safeMaxTokens = windowTokens - outputTokens - guardTokens;
  return Math.floor(Math.min(windowTokens * pct / 100, safeMaxTokens));
}
function triggerPercentText(triggerTokens, windowTokens) {
  if (!Number.isFinite(triggerTokens) || !Number.isInteger(windowTokens) || windowTokens <= 0) return "";
  const pct = triggerTokens * 100 / windowTokens;
  const rounded = Math.round(pct * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
function triggerIsEarly(triggerTokens, windowTokens) {
  return Number.isInteger(triggerTokens) && triggerTokens > 0 && Number.isInteger(windowTokens) && windowTokens > 0 && triggerTokens * 2 < windowTokens;
}
function trimDecimal(text) {
  return text.endsWith(".0") ? text.slice(0, -2) : text;
}
function approxTriggerText(tokens) {
  if (tokens < 1e3) return `~${tokens}`;
  if (tokens >= 1e6) {
    const m = Math.round(tokens / 1e6 * 10) / 10;
    return `~${trimDecimal(m.toFixed(1))}M`;
  }
  const k = Math.round(tokens / 1e3 * 10) / 10;
  return `~${trimDecimal(k.toFixed(1))}K`;
}
function windowStatusText(windowTokens) {
  if (windowTokens < 1e3) return String(windowTokens);
  if (windowTokens >= 1e6) {
    const m = Math.round(windowTokens / 1e6 * 10) / 10;
    return `${trimDecimal(m.toFixed(1))}M`;
  }
  if (windowTokens < 1e5) return `${trimDecimal((windowTokens / 1e3).toFixed(1))}K`;
  return `${Math.round(windowTokens / 1e3)}K`;
}
function compactTokenStatus(triggerTokens, windowTokens) {
  if (!Number.isInteger(triggerTokens) || triggerTokens < 0 || !Number.isInteger(windowTokens) || windowTokens <= 0) return "";
  const pct = triggerPercentText(triggerTokens, windowTokens);
  return `${pct}% \xB7 ${approxTriggerText(triggerTokens)} / ${windowStatusText(windowTokens)}`;
}

// src/client.js
var NS = "qwen38";
var PRESET_ID = "qwen38";
var REVIEW_EFFORTS = Object.freeze(["inherit", "off", "low", "medium", "high", "max"]);
var EYE_OPEN = React.createElement(
  "svg",
  { width: 15, height: 15, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", ariaHidden: true },
  React.createElement("path", { d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z" }),
  React.createElement("circle", { cx: 12, cy: 12, r: 3 })
);
var EYE_CLOSED = React.createElement(
  "svg",
  { width: 15, height: 15, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", ariaHidden: true },
  React.createElement("path", { d: "M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.17 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" }),
  React.createElement("line", { x1: 1, y1: 1, x2: 23, y2: 23 })
);
var COPY = {
  en: {
    title: "Local LLM",
    intro: "Manage local or remote OpenAI-compatible model profiles.",
    localPresetActive: "Local mode is the current default agent preset. New sessions use it.",
    localPresetOther: 'Local mode is available, but the current default agent preset is "{default}". New sessions use {default}; select Local mode on the Agent presets page to enable it.',
    localPresetUnknown: "The current default agent preset could not be read. Check the badge on the Agent presets page.",
    localPresetMissing: "Local mode is not registered in the current preset roster. Reinstall or update the plugin, then restart dsh web.",
    addProfile: "Add local profile",
    edit: "Edit",
    remove: "Delete",
    defaultProfile: "Default",
    deleteConfirm: "Delete this profile? Sessions using this model will need to switch to another model.",
    deleteConfirmYes: "Delete",
    cancel: "Cancel",
    profileSaved: "Profile saved",
    profileDeleted: "Profile deleted",
    invalidIdentity: "Server URL and model must not be empty.",
    advanced: "Advanced settings",
    baseURL: "Server base URL",
    baseURLHint: "OpenAI-compatible API URL, usually ending in /v1.",
    baseURLV1Warning: "This URL does not end in /v1. Most OpenAI-compatible servers expose chat completions under /v1; requests use the address as entered.",
    model: "Model",
    modelHint: "Server model id; also used as the profile card and selector name.",
    customMap: "Manual effort mapping",
    customMapAuto: "Automatic: picks effort names the server supports.",
    customMapHint: "Off: picks effort names the server supports. On: the top row is the levels shown in DSH; the inputs below are the names sent to the model. Blank keeps the level name. The selected level's own budget still applies.",
    mapLevel: "Level",
    mapSendAs: "Wire value",
    effortControl: "Thinking budget cap",
    effortControlHint: "Controls only whether the selected tier's reasoning budget cap is sent; when off, thinking stays enabled and is bounded only by the output cap.",
    effortControlOff: "Off: no thinking budget cap is sent; thinking is bounded only by the output cap.",
    customMapEnable: "Set sent names manually",
    apiKey: "API key",
    apiKeyOptional: "Optional",
    apiKeyHint: "Leave empty when the server needs no authentication.",
    revealKey: "Reveal stored key",
    concealKey: "Conceal stored key",
    window: "Context window and output",
    contextWindow: "Context window",
    maxTokens: "Output cap",
    thinking: "Thinking budgets",
    summarizeImages: "Keep images in summaries",
    summarizeHint: "Off strips images in the summarizer prefill to text placeholders; recommended when vision is offloaded to CPU.",
    keepTurns: "Keep recent reasoning",
    keepTurnsHint: "Only thinking from the most recent assistant turns is kept in the summarizer prefill. Visible answers and tool calls are unchanged; 0 = off (all thinking stripped).",
    toolChars: "Tool result cap (0 = off)",
    experimentalReview: "Experimental reviewer controls",
    reviewEnableHint: "Off by default. Turn on to reveal reviewer-only controls and initialize the output cap at 4096; defaults stay unchanged until then. Applies only to auto-review requests through this profile; ordinary chat is unaffected.",
    reviewMaxTokens: "Reviewer output cap",
    reviewMaxTokensHint: "Experimental output cap for auto-review requests through this profile, including hidden thinking and final JSON. Turning experimental reviewer controls on initializes this field to 4096; edit it to tune or clear to 0 to lift the cap. Reaching the cap makes review fail closed and the tool does not execute.",
    reviewEffort: "Reviewer reasoning effort",
    reviewEffortHint: "Experimental reviewer reasoning effort for auto-review requests through this profile only. Inherit keeps the profile default; Off disables reviewer thinking; other tiers use this profile's mapping and budgets. Lower effort may reduce review accuracy.",
    reviewEffortOptions: ["Inherit", "Off", "Low", "Medium", "High", "Max"],
    save: "Save",
    saving: "Saving\u2026",
    saved: "Saved",
    loading: "Loading\u2026",
    notFound: "This plugin has not registered a settings section on the host side (restart DSH web after installing the plugin, then reopen this page).",
    conflict: "Someone else changed these settings while you were editing. Your edits were discarded; the latest values are shown.",
    invalidNumber: "Every number field must be a positive whole number.",
    invalidReviewMax: "Reviewer output cap must be blank or a positive whole number (0 = off).",
    invalidReviewSetup: "With experimental reviewer controls on, set a positive output cap or choose a reviewer effort other than Inherit, or switch the controls off.",
    invalidTrim: "Keep-turns and tool-result cap must be non-negative whole numbers (0 = off).",
    compactTrigger: "Compaction trigger",
    compactTriggerManual: "Manual trigger",
    compactTriggerHint: "Auto reserves the largest of 15% of the context window, a 16k floor scaled down to 25% on small windows, and the output cap plus guard; the remainder is the trigger. The manual slider spans 1..context window \u2212 output cap \u2212 guard; the value on its right is that Slider max. Other fields stay unchanged.",
    compactTriggerMax: "Slider max {max} tokens",
    compactTriggerEarly: "Compaction starts at only {pct}% of the context window (under 50%), which may happen very often. Lower the output cap, raise the context window, or move the trigger later.",
    invalidTriggerTokens: "Trigger must be a positive whole number of tokens.",
    triggerTooHigh: "For this context window and output cap, the trigger can be at most {max} tokens.",
    triggerNoRoom: "Output cap and safety guard leave no input room in this context window. Lower the output cap or raise the context window.",
    budgetCapLine: "{line}: {term} ({budget}) leaves only {room} tokens of the output cap {cap} for the answer; at least 8192 must stay free (thinking and answers share the cap). Lower that budget or raise that line's cap.",
    remoteError: "Settings request failed: "
  },
  zh: {
    title: "\u672C\u5730\u6A21\u578B",
    intro: "\u7BA1\u7406\u672C\u673A\u6216\u8FDC\u7A0B\u7684 OpenAI \u517C\u5BB9\u6A21\u578B\u914D\u7F6E\u3002",
    localPresetActive: "Local mode \u662F\u5F53\u524D\u9ED8\u8BA4\u7684 Agent \u9884\u8BBE\uFF0C\u65B0\u4F1A\u8BDD\u4F1A\u4F7F\u7528\u5B83\u3002",
    localPresetOther: 'Local mode \u53EF\u7528\uFF0C\u4F46\u5F53\u524D\u9ED8\u8BA4\u7684 Agent \u9884\u8BBE\u662F "{default}"\u3002\u65B0\u4F1A\u8BDD\u4F1A\u4F7F\u7528 {default}\uFF1B\u5728 Agent \u9884\u8BBE\u9875\u9009\u62E9 Local mode \u5373\u53EF\u542F\u7528\u3002',
    localPresetUnknown: "\u6682\u65F6\u8BFB\u4E0D\u5230\u5F53\u524D\u9ED8\u8BA4\u7684 Agent \u9884\u8BBE\uFF0C\u8BF7\u4EE5 Agent \u9884\u8BBE\u9875\u7684\u5FBD\u6807\u4E3A\u51C6\u3002",
    localPresetMissing: "\u5F53\u524D preset \u540D\u518C\u4E2D\u6CA1\u6709\u6CE8\u518C Local mode\u3002\u8BF7\u91CD\u88C5\u6216\u66F4\u65B0\u63D2\u4EF6\u540E\u91CD\u542F dsh web\u3002",
    addProfile: "\u6DFB\u52A0\u672C\u5730\u914D\u7F6E",
    edit: "\u7F16\u8F91",
    remove: "\u5220\u9664",
    defaultProfile: "\u9ED8\u8BA4\u914D\u7F6E",
    deleteConfirm: "\u5220\u9664\u8FD9\u4E2A\u914D\u7F6E\uFF1F\u4F7F\u7528\u8BE5\u6A21\u578B\u7684\u4F1A\u8BDD\u9700\u8981\u53E6\u9009\u6A21\u578B\u3002",
    deleteConfirmYes: "\u5220\u9664",
    cancel: "\u53D6\u6D88",
    profileSaved: "\u914D\u7F6E\u5DF2\u4FDD\u5B58",
    profileDeleted: "\u914D\u7F6E\u5DF2\u5220\u9664",
    invalidIdentity: "\u670D\u52A1\u5668\u5730\u5740\u548C\u6A21\u578B\u4E0D\u80FD\u4E3A\u7A7A\u3002",
    advanced: "\u9AD8\u7EA7\u8BBE\u7F6E",
    baseURL: "\u670D\u52A1\u5668\u5730\u5740",
    baseURLHint: "OpenAI \u517C\u5BB9 API \u5730\u5740\uFF0C\u901A\u5E38\u4EE5 /v1 \u7ED3\u5C3E\u3002",
    baseURLV1Warning: "\u8FD9\u4E2A\u5730\u5740\u4E0D\u4EE5 /v1 \u7ED3\u5C3E\u3002\u591A\u6570 OpenAI \u517C\u5BB9\u670D\u52A1\u5728 /v1 \u4E0B\u63D0\u4F9B\u804A\u5929\u63A5\u53E3\uFF1B\u8BF7\u6C42\u6309\u6240\u586B\u5730\u5740\u539F\u6837\u53D1\u9001\u3002",
    model: "\u6A21\u578B",
    modelHint: "\u670D\u52A1\u7AEF\u7684\u6A21\u578B ID\uFF0C\u540C\u65F6\u7528\u4F5C\u914D\u7F6E\u5361\u7247\u548C\u9009\u62E9\u5668\u540D\u79F0\u3002",
    customMap: "\u624B\u52A8 Effort \u6620\u5C04",
    customMapAuto: "\u81EA\u52A8\uFF1A\u6309\u670D\u52A1\u5668\u652F\u6301\u60C5\u51B5\u9009\u62E9\u53D1\u9001\u540D\u3002",
    customMapHint: "\u5173\uFF1A\u6309\u670D\u52A1\u5668\u652F\u6301\u60C5\u51B5\u81EA\u52A8\u9009\u62E9\u53D1\u9001\u540D\u3002\u5F00\uFF1A\u4E0A\u6392\u662F DSH \u663E\u793A\u7684\u6863\u4F4D\uFF0C\u4E0B\u6392\u8F93\u5165\u6846\u662F\u53D1\u7ED9\u6A21\u578B\u7684\u53D1\u9001\u540D\uFF1B\u7559\u7A7A\u6CBF\u7528\u6863\u4F4D\u540D\u3002\u9884\u7B97\u4ECD\u53D6\u6240\u9009\u6863\u4F4D\u81EA\u5DF1\u7684\u9884\u7B97\u3002",
    mapLevel: "\u6863\u4F4D",
    mapSendAs: "\u5B9E\u9645\u53D1\u9001",
    effortControl: "\u601D\u8003\u9884\u7B97\u4E0A\u9650",
    effortControlHint: "\u53EA\u63A7\u5236\u8BE5\u6863\u601D\u8003\u9884\u7B97\u4E0A\u9650\u662F\u5426\u53D1\u9001\uFF1B\u5173\u95ED\u65F6\u601D\u8003\u4ECD\u5F00\u542F\uFF0C\u53EA\u53D7\u8F93\u51FA\u4E0A\u9650\u7EA6\u675F\u3002",
    effortControlOff: "\u5173\uFF1A\u4E0D\u53D1\u601D\u8003\u9884\u7B97\u4E0A\u9650\uFF0C\u601D\u8003\u53EA\u53D7\u8F93\u51FA\u4E0A\u9650\u7EA6\u675F\u3002",
    customMapEnable: "\u624B\u52A8\u6307\u5B9A\u53D1\u9001\u540D",
    apiKey: "API \u5BC6\u94A5",
    apiKeyOptional: "\u53EF\u7559\u7A7A",
    apiKeyHint: "\u670D\u52A1\u7AEF\u65E0\u9700\u8BA4\u8BC1\u65F6\u7559\u7A7A\u5373\u53EF\u3002",
    revealKey: "\u663E\u793A\u5DF2\u4FDD\u5B58\u7684\u5BC6\u94A5",
    concealKey: "\u9690\u85CF\u5DF2\u4FDD\u5B58\u7684\u5BC6\u94A5",
    window: "\u4E0A\u4E0B\u6587\u7A97\u53E3\u4E0E\u8F93\u51FA",
    contextWindow: "\u4E0A\u4E0B\u6587\u7A97\u53E3",
    maxTokens: "\u8F93\u51FA\u4E0A\u9650",
    thinking: "\u601D\u8003\u9884\u7B97",
    summarizeImages: "\u6458\u8981\u4FDD\u7559\u56FE\u7247",
    summarizeHint: "\u5173\u95ED\u65F6\u6458\u8981\u9884\u586B\u5145\u91CC\u7684\u56FE\u7247\u66FF\u6362\u4E3A\u6587\u672C\u5360\u4F4D\u7B26\uFF1B\u89C6\u89C9\u6A21\u578B\u5378\u8F7D\u5230 CPU \u65F6\u63A8\u8350\u4F7F\u7528\u3002",
    keepTurns: "\u4FDD\u7559\u8FD1\u671F\u601D\u8003",
    keepTurnsHint: "\u6458\u8981\u9884\u586B\u5145\u53EA\u4FDD\u7559\u6700\u8FD1\u8FD9\u4E9B\u52A9\u624B\u8F6E\u7684\u601D\u8003\u5185\u5BB9\uFF1B\u53EF\u89C1\u56DE\u7B54\u548C\u5DE5\u5177\u8C03\u7528\u4E0D\u53D7\u5F71\u54CD\uFF1B0 = \u5173\uFF0C\u5168\u90E8\u4E0D\u4FDD\u7559\u3002",
    toolChars: "\u5DE5\u5177\u7ED3\u679C\u4E0A\u9650\uFF080 = \u5173\uFF09",
    experimentalReview: "\u5B9E\u9A8C\u6027\u8BC4\u5BA1\u5668\u8BBE\u7F6E",
    reviewEnableHint: "\u9ED8\u8BA4\u5173\u95ED\u3002\u6253\u5F00\u540E\u663E\u793A reviewer \u4E13\u7528\u8BBE\u7F6E\uFF0C\u5E76\u628A\u8BC4\u5BA1\u5668\u8F93\u51FA\u4E0A\u9650\u521D\u59CB\u4E3A 4096\uFF1B\u6253\u5F00\u524D\u4FDD\u6301\u539F\u6709\u884C\u4E3A\u3002\u53EA\u4F5C\u7528\u4E8E\u672C\u914D\u7F6E\u7684 auto-review \u8BF7\u6C42\uFF0C\u666E\u901A\u804A\u5929\u4E0D\u53D7\u5F71\u54CD\u3002",
    reviewMaxTokens: "\u8BC4\u5BA1\u5668\u8F93\u51FA\u4E0A\u9650",
    reviewMaxTokensHint: "\u5B9E\u9A8C\u6027\u7684 auto-review \u8F93\u51FA\u4E0A\u9650\uFF0C\u542B\u9690\u85CF\u601D\u8003\u4E0E\u6700\u7EC8 JSON\u3002\u6253\u5F00\u5B9E\u9A8C\u6027\u8BC4\u5BA1\u5668\u8BBE\u7F6E\u65F6\u6B64\u5B57\u6BB5\u521D\u59CB\u4E3A 4096\uFF0C\u53EF\u4FEE\u6539\uFF1B\u6E05\u7A7A\u6216\u586B 0 \u89E3\u9664\u8F93\u51FA\u5E3D\u3002\u89E6\u5230\u4E0A\u9650\u65F6\u8BC4\u5BA1 fail closed\uFF0C\u5DE5\u5177\u4E0D\u6267\u884C\u3002",
    reviewEffort: "\u8BC4\u5BA1\u5668\u63A8\u7406\u6863\u4F4D",
    reviewEffortHint: "\u5B9E\u9A8C\u6027\u7684 reviewer reasoning effort\uFF0C\u53EA\u8986\u76D6\u672C\u914D\u7F6E\u7684 auto-review \u8BF7\u6C42\u3002\u6CBF\u7528 = \u4FDD\u6301\u914D\u7F6E\u9ED8\u8BA4\uFF1B\u5173\u95ED = reviewer \u4E0D\u601D\u8003\uFF1B\u5176\u4ED6\u6863\u4F4D\u6CBF\u7528\u672C\u914D\u7F6E\u7684\u6620\u5C04\u4E0E\u9884\u7B97\u3002\u8F83\u4F4E\u6863\u4F4D\u53EF\u80FD\u964D\u4F4E\u8BC4\u5BA1\u51C6\u786E\u6027\u3002",
    reviewEffortOptions: ["\u6CBF\u7528", "\u5173\u95ED", "Low", "Medium", "High", "Max"],
    save: "\u4FDD\u5B58",
    saving: "\u4FDD\u5B58\u4E2D\u2026",
    saved: "\u5DF2\u4FDD\u5B58",
    loading: "\u52A0\u8F7D\u4E2D\u2026",
    notFound: "\u5BBF\u4E3B\u8FD8\u6CA1\u6709\u6CE8\u518C\u8FD9\u4E2A\u63D2\u4EF6\u7684\u8BBE\u7F6E\u9875\u3002\u5B89\u88C5\u6216\u66F4\u65B0\u63D2\u4EF6\u540E\u91CD\u542F DSH web\uFF0C\u518D\u91CD\u65B0\u6253\u5F00\u672C\u9875\u3002",
    conflict: "\u6709\u4EBA\u5728\u4F60\u7F16\u8F91\u65F6\u4FEE\u6539\u4E86\u8FD9\u4E9B\u8BBE\u7F6E\u3002\u4F60\u7684\u6539\u52A8\u5DF2\u4E22\u5F03\uFF0C\u5F53\u524D\u663E\u793A\u7684\u662F\u6700\u65B0\u503C\u3002",
    invalidNumber: "\u6240\u6709\u6570\u5B57\u5B57\u6BB5\u5FC5\u987B\u662F\u6B63\u6574\u6570\u3002",
    invalidReviewMax: "\u8BC4\u5BA1\u8F93\u51FA\u4E0A\u9650\u5FC5\u987B\u7559\u7A7A\uFF0C\u6216\u586B\u6B63\u6574\u6570\uFF080 = \u5173\u95ED\uFF09\u3002",
    invalidReviewSetup: "\u5DF2\u6253\u5F00\u5B9E\u9A8C\u6027\u8BC4\u5BA1\u5668\u8BBE\u7F6E\u65F6\uFF0C\u5FC5\u987B\u8BBE\u7F6E\u6B63\u7684\u8BC4\u5BA1\u5668\u8F93\u51FA\u4E0A\u9650\uFF0C\u6216\u9009\u62E9\u201C\u6CBF\u7528\u201D\u4EE5\u5916\u7684\u8BC4\u5BA1\u5668\u63A8\u7406\u6863\u4F4D\uFF1B\u5426\u5219\u628A\u5F00\u5173\u5173\u95ED\u3002",
    invalidTrim: "\u4FDD\u7559\u8F6E\u6570\u4E0E\u5DE5\u5177\u7ED3\u679C\u4E0A\u9650\u5FC5\u987B\u662F\u975E\u8D1F\u6574\u6570\uFF080 = \u5173\uFF09\u3002",
    compactTrigger: "\u538B\u7F29\u89E6\u53D1\u70B9",
    compactTriggerManual: "\u624B\u52A8\u89E6\u53D1\u70B9",
    compactTriggerHint: "\u81EA\u52A8\u4F1A\u5148\u5728\u4E0A\u4E0B\u6587\u7A97\u53E3\u91CC\u7559\u51FA\u7A7A\u95F4\uFF1A\u7A97\u53E3\u7684 15%\u3001\u6700\u9AD8 16k \u4E14\u5C0F\u7A97\u53E3\u6309 25% \u7F29\u5C0F\u7684\u4E0B\u9650\u3001\u8F93\u51FA\u4E0A\u9650+\u62A4\u680F\uFF0C\u53D6\u4E09\u8005\u6700\u5927\u503C\uFF0C\u4F59\u4E0B\u5C31\u662F\u89E6\u53D1\u70B9\u3002\u624B\u52A8\u6ED1\u6746\u8303\u56F4 1..\u4E0A\u4E0B\u6587\u7A97\u53E3\u2212\u8F93\u51FA\u4E0A\u9650\u2212\u62A4\u680F\uFF1B\u53F3\u4FA7\u201C\u6ED1\u6746\u4E0A\u9650\u201D\u5C31\u662F\u8BE5\u6700\u5927\u503C\u3002\u5176\u4ED6\u5B57\u6BB5\u4E0D\u4F1A\u8DDF\u7740\u6539\u3002",
    compactTriggerMax: "\u6ED1\u6746\u4E0A\u9650 {max} tokens",
    compactTriggerEarly: "\u538B\u7F29\u4F1A\u5728\u4E0A\u4E0B\u6587\u7A97\u53E3\u4EC5\u7528\u5230 {pct}% \u65F6\u5F00\u59CB\uFF08\u4F4E\u4E8E 50%\uFF09\uFF0C\u53EF\u80FD\u4F1A\u5F88\u9891\u7E41\u3002\u53EF\u964D\u4F4E\u8F93\u51FA\u4E0A\u9650\u3001\u589E\u5927\u4E0A\u4E0B\u6587\u7A97\u53E3\uFF0C\u6216\u628A\u89E6\u53D1\u70B9\u8C03\u665A\u3002",
    invalidTriggerTokens: "\u89E6\u53D1\u70B9\u5FC5\u987B\u662F\u5927\u4E8E 0 \u7684\u6574\u6570 token\u3002",
    triggerTooHigh: "\u5F53\u524D\u4E0A\u4E0B\u6587\u7A97\u53E3\u548C\u8F93\u51FA\u4E0A\u9650\u4E0B\uFF0C\u89E6\u53D1\u70B9\u6700\u591A\u4E3A {max} tokens\u3002",
    triggerNoRoom: "\u8F93\u51FA\u4E0A\u9650\u548C\u5B89\u5168\u62A4\u680F\u5360\u6EE1\u4E86\u4E0A\u4E0B\u6587\u7A97\u53E3\uFF0C\u6CA1\u6709\u8F93\u5165\u7A7A\u95F4\u3002\u8BF7\u964D\u4F4E\u8F93\u51FA\u4E0A\u9650\u6216\u589E\u5927\u4E0A\u4E0B\u6587\u7A97\u53E3\u3002",
    budgetCapLine: "{line} \u7EBF\uFF1A{term}\uFF08{budget}\uFF09\u5728\u8F93\u51FA\u4E0A\u9650 {cap} \u4E0B\u53EA\u7ED9\u56DE\u7B54\u7559\u4E86 {room} tokens\uFF0C\u81F3\u5C11\u9700\u4FDD\u7559 8192\uFF08\u601D\u8003\u548C\u56DE\u7B54\u5171\u7528\u8BE5\u4E0A\u9650\uFF09\u3002\u8BF7\u4E0B\u8C03\u8BE5\u9884\u7B97\u6216\u63D0\u9AD8\u8BE5\u7EBF\u4E0A\u9650\u3002",
    remoteError: "\u8BBE\u7F6E\u8BF7\u6C42\u5931\u8D25\uFF1A"
  }
};
function localPresetStatusState(status) {
  if (status === void 0 || status === null) return "idle";
  if (status.localIsDefault === true) return "done";
  if (status.hasLocalPreset === false) return "warning";
  if (typeof status.defaultPreset === "string" && status.defaultPreset !== "") return "warning";
  return "idle";
}
function localPresetStatusCopy(status, t) {
  if (status === void 0 || status === null) return t.localPresetUnknown;
  if (status.hasLocalPreset === false) return t.localPresetMissing;
  if (status.localIsDefault === true) return t.localPresetActive;
  if (typeof status.defaultPreset === "string" && status.defaultPreset !== "") {
    return t.localPresetOther.replaceAll("{default}", status.defaultPreset);
  }
  return t.localPresetUnknown;
}
function Field({ label, help, children }) {
  return React.createElement(
    "div",
    { className: "qol-field" },
    React.createElement(
      "div",
      { className: "qol-fieldHead" },
      React.createElement("label", { className: "qol-fieldLabel" }, label),
      help === void 0 ? null : React.createElement(Help, { text: help })
    ),
    children
  );
}
function Help({ text }) {
  return React.createElement(
    import_client.Tooltip,
    {
      label: text,
      side: "right",
      delayMs: 0,
      focusDelayMs: 0,
      portal: true,
      openOnClick: true
    },
    React.createElement("button", {
      type: "button",
      className: "qol-help",
      "aria-label": text
    }, "?")
  );
}
function digitsOnly(setValue) {
  return (e) => {
    setValue(e.target.value.replace(/\D/g, ""));
  };
}
var LINE_WINDOW_DEFAULTS = Object.freeze({
  ninfer: { contextWindow: 131072, maxTokens: 32768 },
  llamacpp: { contextWindow: 131072, maxTokens: 32768 },
  tabbyapi: { contextWindow: 131072, maxTokens: 32768 },
  omlx: { contextWindow: 131072, maxTokens: 32768 }
});
function findBudgetCapViolation(capText, budgetPairs) {
  const cap = Number.parseInt(capText, 10);
  if (!Number.isInteger(cap) || cap <= 0) return null;
  for (const { term, text } of budgetPairs) {
    const budget = Number.parseInt(text, 10);
    if (!Number.isInteger(budget)) continue;
    if (budget + TEXT_RESERVE_TOKENS > cap) return { term, budget, cap, room: cap - budget };
  }
  return null;
}
function budgetPairsOf(record) {
  const defaultBudget = record.defaultBudget ?? record.defaultThinkingBudget;
  return [
    { term: "low", text: record.low },
    { term: "medium", text: record.medium },
    { term: "high", text: record.high },
    { term: "max", text: record.max },
    { term: "defaultThinkingBudget", text: defaultBudget }
  ];
}
var EFFORT_TIERS = ["low", "medium", "high", "xhigh", "max"];
function effortMapOf(map) {
  const src = map !== null && typeof map === "object" ? map : {};
  const pick = (tier) => typeof src[tier] === "string" ? src[tier] : "";
  const out = { low: pick("low"), medium: pick("medium"), high: pick("high"), xhigh: pick("xhigh"), max: pick("max") };
  if (out.max === "" && out.xhigh !== "") out.max = out.xhigh;
  for (const tier of ["low", "medium", "high", "max"]) {
    if (out[tier] === tier) out[tier] = "";
  }
  return out;
}
function effortMapObject(map) {
  const out = {};
  for (const tier of EFFORT_TIERS) {
    const value = String(map?.[tier] ?? "").trim();
    if (value !== "") out[tier] = value;
  }
  return out;
}
function suggestedEffortMap(model) {
  const m = String(model ?? "").toLowerCase();
  if (m.includes("deepseek")) return { low: "low", medium: "high", high: "high", xhigh: "max", max: "max" };
  if (m.includes("qwen4")) return { low: "low", medium: "high", high: "high", xhigh: "xhigh", max: "xhigh" };
  if (m.includes("minimax")) return { low: "low", medium: "medium", high: "high", xhigh: "xhigh", max: "max" };
  if (m.includes("glm")) return { low: "low", medium: "high", high: "high", xhigh: "max", max: "max" };
  if (m.includes("qwen3.8") || m.includes("qwen3-8") || m.includes("qwen3_8")) {
    return { low: "low", medium: "medium", high: "xhigh", xhigh: "xhigh", max: "xhigh" };
  }
  return { low: "low", medium: "medium", high: "high", xhigh: "xhigh", max: "max" };
}
function toDraft(value) {
  const dialect = value?.dialect ?? "llamacpp";
  const d = LINE_WINDOW_DEFAULTS[dialect] ?? LINE_WINDOW_DEFAULTS.llamacpp;
  const src = value ?? {};
  const budget = src.thinkingBudgets ?? {};
  const summarize = src.summarize ?? {};
  const legacyTop = budget.xhigh !== void 0 && budget.max === void 0;
  const effortField = typeof src.effortField === "string" && src.effortField !== "" ? src.effortField : dialect === "llamacpp" ? "kwargs" : "top";
  const budgetField = typeof src.budgetField === "string" && src.budgetField !== "" ? src.budgetField : dialect === "omlx" ? "thinking_budget" : "reasoning_budget_tokens";
  const windowTokens = Number.parseInt(String(src.contextWindow ?? d.contextWindow), 10);
  const outputTokens = Number.parseInt(String(src.maxTokens ?? d.maxTokens), 10);
  const autoGeometry = autoCompactTriggerTokens(windowTokens, outputTokens);
  let triggerAuto = true;
  let triggerTokens = autoGeometry.triggerTokens > 0 ? String(autoGeometry.triggerTokens) : "";
  if (src.compactTriggerAuto !== true) {
    const explicitTokens = Number.isInteger(src.compactTriggerTokens) && src.compactTriggerTokens > 0 ? src.compactTriggerTokens : void 0;
    const legacyPct = Number.isInteger(src.compactThresholdPct) && src.compactThresholdPct >= 50 && src.compactThresholdPct <= 99 ? src.compactThresholdPct : void 0;
    if (explicitTokens !== void 0) {
      triggerAuto = false;
      triggerTokens = String(explicitTokens);
    } else if (legacyPct !== void 0) {
      const legacy = legacyCompactTriggerTokens(windowTokens, outputTokens, legacyPct);
      triggerAuto = false;
      triggerTokens = Number.isInteger(legacy) && legacy > 0 ? String(legacy) : "";
    }
  }
  const reviewCap = Number.isInteger(src.reviewMaxTokens) && src.reviewMaxTokens > 0 ? String(src.reviewMaxTokens) : "";
  const reviewEffort = REVIEW_EFFORTS.includes(src.reviewEffort) ? src.reviewEffort : "inherit";
  return {
    dialect,
    effortField,
    budgetField,
    baseURL: src.baseURL ?? "",
    model: src.model ?? "",
    apiKey: src.apiKey ?? "",
    contextWindow: String(src.contextWindow ?? d.contextWindow),
    maxTokens: String(src.maxTokens ?? d.maxTokens),
    low: String(budget.low ?? 2048),
    medium: String(budget.medium ?? 4096),
    high: String(budget.high ?? (legacyTop ? budget.xhigh : 8192)),
    xhigh: String(budget.xhigh ?? 16384),
    max: String(budget.max ?? (legacyTop ? budget.xhigh : 16384)),
    effortMap: effortMapOf(src.thinkingLevelMap),
    defaultBudget: String(src.defaultThinkingBudget ?? 16384),
    defaultEffort: typeof src.defaultEffort === "string" && src.defaultEffort !== "" ? src.defaultEffort === "xhigh" ? "max" : src.defaultEffort : "medium",
    effortControl: src.effortControl !== false,
    reviewEnabled: reviewCap !== "" || reviewEffort !== "inherit",
    reviewMaxTokens: reviewCap,
    reviewEffort,
    images: summarize.images ?? "keep",
    keepTurns: String(summarize.keepTurns ?? 5),
    toolChars: String(summarize.toolChars ?? 2e3),
    triggerAuto,
    triggerTokens
  };
}
function toSavePatch(draft) {
  const map = effortMapObject(draft.effortMap);
  const reviewEnabled = draft.reviewEnabled === void 0 ? reviewControlsActive(draft) : draft.reviewEnabled === true;
  const reviewCap = reviewEnabled ? String(draft.reviewMaxTokens ?? "").trim() : "";
  const reviewEffort = reviewEnabled && REVIEW_EFFORTS.includes(draft.reviewEffort) ? draft.reviewEffort : "inherit";
  return {
    // Empty the legacy line selector: the backend reads `lines[line]` over
    // the top level while it is set, which would hide UI saves. The block
    // records stay in the document but stop being consulted.
    line: "",
    dialect: draft.dialect,
    effortField: draft.effortField,
    budgetField: draft.budgetField,
    baseURL: draft.baseURL,
    model: draft.model,
    // One model field in the UI; the selector name stays the model id (the
    // config key remains available to patch/env profiles and is cleared here).
    displayName: "",
    apiKey: draft.apiKey,
    contextWindow: Number.parseInt(draft.contextWindow, 10),
    maxTokens: Number.parseInt(draft.maxTokens, 10),
    thinkingBudgets: {
      low: Number.parseInt(draft.low, 10),
      medium: Number.parseInt(draft.medium, 10),
      high: Number.parseInt(draft.high, 10),
      // Legacy alias key: mirror max so older profiles' hidden xhigh slot
      // follows the exposed max tier instead of retaining a stale high cap.
      xhigh: Number.parseInt(draft.max, 10),
      max: Number.parseInt(draft.max, 10)
    },
    defaultThinkingBudget: Number.parseInt(draft.defaultBudget, 10),
    defaultEffort: draft.defaultEffort,
    effortControl: draft.effortControl,
    reviewMaxTokens: reviewCap === "" ? 0 : Number.parseInt(reviewCap, 10),
    reviewEffort,
    // Sparse update writes every exposed key explicitly (empty = no manual
    // override) so deep-merge cannot leave stale entries behind; the hidden
    // legacy xhigh slot is always cleared.
    thinkingLevelMap: { low: map.low ?? "", medium: map.medium ?? "", high: map.high ?? "", xhigh: "", max: map.max ?? "" },
    summarize: {
      images: draft.images,
      keepTurns: Number.parseInt(draft.keepTurns, 10),
      toolChars: Number.parseInt(draft.toolChars, 10)
    },
    compactTriggerAuto: draft.triggerAuto,
    compactTriggerTokens: draft.triggerAuto ? 0 : Number.parseInt(draft.triggerTokens, 10)
  };
}
function toProfileRecord(draft) {
  const { line: _line, ...record } = toSavePatch(draft);
  return record;
}
function newProfileDraft() {
  const base = toDraft({ dialect: "llamacpp", effortField: "top", budgetField: "reasoning_budget_tokens" });
  return {
    ...base,
    baseURL: "",
    model: "",
    apiKey: "",
    effortControl: true,
    effortMap: { low: "", medium: "", high: "", max: "", xhigh: "" }
  };
}
function baseURLMissingV1(value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (text === "") return false;
  const withoutQuery = text.split(/[?#]/, 1)[0].replace(/\/+$/, "");
  return !/\/v1$/i.test(withoutQuery);
}
var DEFAULT_PROFILE_KEY = "__default__";
function freshProfileId(profiles) {
  let id;
  do {
    id = `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  } while (id === DEFAULT_PROFILE_KEY || Object.hasOwn(profiles ?? {}, id));
  return id;
}
function QwenLocalSectionEntry({ useLocale, load, save, remove }) {
  const locale = useLocale((snapshot) => snapshot.active === "zh" ? "zh" : "en");
  const t = COPY[locale];
  const [state, setState] = React.useState({
    status: "loading",
    error: null,
    guardError: null,
    view: null,
    draft: null,
    agentPresets: null,
    page: "list",
    editingId: null,
    busy: false,
    notice: null,
    confirmDelete: null
  });
  const [revealedKey, setRevealedKey] = React.useState(false);
  const reviewControlsRef = React.useRef(null);
  const setDraft = (patch) => setState((s) => ({ ...s, draft: s.draft === null ? null : { ...s.draft, ...patch }, guardError: null, notice: null }));
  const violationCopy = (lineName, v) => t.budgetCapLine.replaceAll("{line}", lineName).replaceAll("{term}", v.term).replaceAll("{budget}", v.budget.toLocaleString("en-US")).replaceAll("{cap}", v.cap.toLocaleString("en-US")).replaceAll("{room}", v.room.toLocaleString("en-US"));
  React.useEffect(() => {
    let alive = true;
    load().then((result) => {
      if (!alive) return;
      if (result.ok) setState({ status: "ready", error: null, guardError: null, view: result.value, draft: null, agentPresets: result.agentPresets ?? null, page: "list", editingId: null, busy: false, notice: null, confirmDelete: null });
      else setState({ status: "error", error: result.ok === false && result.error === "ns-missing" ? t.notFound : result.error, view: null, draft: null, page: "list", editingId: null, busy: false, notice: null, confirmDelete: null });
    }).catch((error) => {
      if (!alive) return;
      setState({ status: "error", error: t.remoteError + (error instanceof Error ? error.message : String(error)), view: null, draft: null, page: "list", editingId: null, busy: false, notice: null, confirmDelete: null });
    });
    return () => {
      alive = false;
    };
  }, []);
  const openProfile = (id) => {
    const value = state.view?.value ?? {};
    const profiles = value.profiles !== null && typeof value.profiles === "object" ? value.profiles : {};
    if (id !== DEFAULT_PROFILE_KEY && !Object.hasOwn(profiles, id)) return;
    const draft2 = id === DEFAULT_PROFILE_KEY ? toDraft(value) : toDraft(profiles[id]);
    setRevealedKey(false);
    setState((s) => ({ ...s, page: "edit", editingId: id, draft: draft2, error: null, guardError: null, notice: null, confirmDelete: null }));
  };
  const openNewProfile = () => {
    const profiles = state.view?.value?.profiles ?? {};
    setRevealedKey(false);
    setState((s) => ({
      ...s,
      page: "edit",
      editingId: freshProfileId(profiles),
      draft: newProfileDraft(),
      error: null,
      guardError: null,
      notice: null,
      confirmDelete: null
    }));
  };
  const backToList = () => {
    setRevealedKey(false);
    setState((s) => ({ ...s, page: "list", editingId: null, draft: null, error: null, guardError: null, notice: null, confirmDelete: null }));
  };
  const requestDelete = (id) => setState((s) => ({ ...s, confirmDelete: id, notice: null, error: null }));
  const cancelDelete = () => setState((s) => ({ ...s, confirmDelete: null }));
  const confirmDeleteNow = async () => {
    const { view: view2, confirmDelete } = state;
    if (confirmDelete === null || view2 === null) return;
    setState((s) => ({ ...s, busy: true, error: null, notice: null }));
    const result = await remove(view2, confirmDelete);
    if (result.ok) {
      setState((s) => ({
        ...s,
        busy: false,
        view: result.value,
        page: "list",
        editingId: null,
        draft: null,
        notice: "deleted",
        confirmDelete: null,
        error: null,
        guardError: null
      }));
    } else if (result.code === "settings-conflict") {
      const fresh = await load();
      if (fresh.ok) setState({ status: "ready", error: t.conflict, guardError: null, view: fresh.value, draft: null, agentPresets: fresh.agentPresets ?? null, page: "list", editingId: null, busy: false, notice: null, confirmDelete: null });
      else setState((s) => ({ ...s, busy: false, error: t.remoteError + fresh.error, confirmDelete: null }));
    } else {
      setState((s) => ({ ...s, busy: false, error: t.remoteError + result.error, confirmDelete: null }));
    }
  };
  const doSave = async () => {
    const { view: view2, draft: draft2, editingId } = state;
    if (draft2.baseURL.trim() === "" || draft2.model.trim() === "") {
      setState((s) => ({ ...s, error: null, guardError: t.invalidIdentity }));
      return;
    }
    const numberError = draftNumberError(draft2);
    if (numberError !== null) {
      setState((s) => ({ ...s, error: null, guardError: t[numberError] }));
      return;
    }
    const budgetsActive2 = draft2.effortControl !== false && draft2.budgetField !== "none";
    const windowForSave = Number.parseInt(draft2.contextWindow, 10);
    const outputForSave = Number.parseInt(draft2.maxTokens, 10);
    const geometryOk2 = windowForSave > 0 && outputForSave > 0 && windowForSave > outputForSave;
    const autoGeometry2 = geometryOk2 ? autoCompactTriggerTokens(windowForSave, outputForSave) : null;
    if (!geometryOk2 || autoGeometry2.safeMaxTokens <= 0) {
      setState((s) => ({ ...s, error: null, guardError: t.triggerNoRoom }));
      return;
    }
    if (draft2.triggerAuto !== true) {
      const triggerText = String(draft2.triggerTokens ?? "");
      if (!/^\d+$/.test(triggerText) || Number.parseInt(triggerText, 10) <= 0) {
        setState((s) => ({ ...s, error: null, guardError: t.invalidTriggerTokens }));
        return;
      }
      const manualTrigger = Number.parseInt(triggerText, 10);
      if (manualTrigger > autoGeometry2.safeMaxTokens) {
        setState((s) => ({ ...s, error: null, guardError: t.triggerTooHigh.replace("{max}", autoGeometry2.safeMaxTokens.toLocaleString("en-US")) }));
        return;
      }
    }
    const guard = budgetsActive2 ? findBudgetCapViolation(draft2.maxTokens, budgetPairsOf(draft2)) : null;
    if (guard !== null) {
      setState((s) => ({ ...s, error: null, guardError: violationCopy(draft2.dialect, guard) }));
      return;
    }
    setState((s) => ({ ...s, busy: true, error: null, guardError: null }));
    const patch = editingId === DEFAULT_PROFILE_KEY ? toSavePatch(draft2) : { profiles: { [editingId]: toProfileRecord(draft2) } };
    const result = await save(view2, patch);
    if (result.ok) {
      setRevealedKey(false);
      setState((s) => ({
        ...s,
        busy: false,
        view: result.value,
        draft: null,
        page: "list",
        editingId: null,
        notice: "saved",
        confirmDelete: null,
        error: null,
        guardError: null
      }));
    } else if (result.code === "settings-conflict") {
      const fresh = await load();
      if (fresh.ok) setState({ status: "ready", error: t.conflict, guardError: null, view: fresh.value, draft: null, agentPresets: fresh.agentPresets ?? null, page: "list", editingId: null, busy: false, notice: null, confirmDelete: null });
      else setState((s) => ({ ...s, busy: false, error: t.remoteError + fresh.error }));
    } else {
      setState((s) => ({ ...s, busy: false, error: t.remoteError + result.error }));
    }
  };
  if (state.status === "loading") {
    return React.createElement("div", { className: "qol" }, t.loading);
  }
  if (state.status === "error") {
    return React.createElement("div", { className: "qol" }, state.error);
  }
  const { view } = state;
  const presetStatus = React.createElement(
    "div",
    { className: "qol-statusRow", role: "status" },
    React.createElement(import_client.StateDot, { state: localPresetStatusState(state.agentPresets), className: "qol-statusDot" }),
    React.createElement("span", null, localPresetStatusCopy(state.agentPresets, t))
  );
  if (state.page === "list" || state.draft === null) {
    const value = view.value ?? {};
    const profiles = value.profiles !== null && typeof value.profiles === "object" && !Array.isArray(value.profiles) ? value.profiles : {};
    const cards = [{
      id: DEFAULT_PROFILE_KEY,
      isDefault: true,
      title: value.displayName || value.model || t.defaultProfile,
      baseURL: typeof value.baseURL === "string" ? value.baseURL : ""
    }, ...Object.entries(profiles).map(([id, profile]) => ({
      id,
      isDefault: false,
      title: profile.displayName || profile.model || id,
      baseURL: typeof profile.baseURL === "string" ? profile.baseURL : ""
    }))];
    const notice = state.notice === "saved" ? t.profileSaved : state.notice === "deleted" ? t.profileDeleted : null;
    return React.createElement(
      "div",
      { className: "qol" },
      React.createElement(
        "div",
        { className: "qol-headGroup" },
        React.createElement("h2", { className: "qol-title" }, t.title),
        React.createElement("p", { className: "qol-intro" }, t.intro)
      ),
      presetStatus,
      notice === null ? null : React.createElement("p", { className: "qol-notice", role: "status" }, notice),
      React.createElement(
        "div",
        { className: "qol-profileList" },
        cards.map((card) => React.createElement(
          "div",
          { key: card.id, className: "qol-profileCard" },
          React.createElement(
            "div",
            { className: "qol-profileRow" },
            React.createElement(
              "div",
              { className: "qol-profileInfo" },
              React.createElement(
                "div",
                { className: "qol-profileHead" },
                React.createElement("span", { className: "qol-profileName" }, card.title),
                card.isDefault ? React.createElement("span", { className: "qol-profileTag" }, t.defaultProfile) : null
              ),
              React.createElement("div", { className: "qol-profileMeta" }, card.baseURL || "\u2014")
            ),
            React.createElement(
              "div",
              { className: "qol-profileActions" },
              React.createElement("button", {
                type: "button",
                className: "qol-rowButton qol-rowSecondary",
                onClick: () => {
                  openProfile(card.id);
                }
              }, t.edit),
              card.isDefault ? null : React.createElement("button", {
                type: "button",
                className: "qol-rowButton qol-rowDanger",
                onClick: () => {
                  requestDelete(card.id);
                }
              }, t.remove)
            )
          ),
          state.confirmDelete === card.id ? React.createElement(
            "div",
            { className: "qol-confirmRow", role: "group" },
            React.createElement("span", { className: "qol-confirmText" }, t.deleteConfirm),
            React.createElement(
              "span",
              { className: "qol-confirmActions" },
              React.createElement("button", {
                type: "button",
                className: "qol-rowButton qol-rowSecondary",
                onClick: cancelDelete
              }, t.cancel),
              React.createElement("button", {
                type: "button",
                className: "qol-rowButton qol-rowDanger",
                disabled: state.busy,
                onClick: () => {
                  void confirmDeleteNow();
                }
              }, t.deleteConfirmYes)
            )
          ) : null
        ))
      ),
      state.error === null ? null : React.createElement("p", { className: "qol-error", role: "alert" }, state.error),
      React.createElement(
        "div",
        { className: "qol-addRow" },
        React.createElement("button", {
          type: "button",
          className: "qol-addButton",
          onClick: openNewProfile
        }, `+ ${t.addProfile}`)
      )
    );
  }
  const { draft } = state;
  const windowTokens = /^\d+$/.test(draft.contextWindow) ? Number.parseInt(draft.contextWindow, 10) : 0;
  const outputTokens = /^\d+$/.test(draft.maxTokens) ? Number.parseInt(draft.maxTokens, 10) : 0;
  const budgetsActive = draft.effortControl !== false && draft.budgetField !== "none";
  const geometryOk = windowTokens > 0 && outputTokens > 0 && windowTokens > outputTokens;
  const autoGeometry = geometryOk ? autoCompactTriggerTokens(windowTokens, outputTokens) : null;
  const safeMax = autoGeometry !== null ? autoGeometry.safeMaxTokens : -1;
  const autoTokens = autoGeometry !== null && autoGeometry.triggerTokens > 0 ? autoGeometry.triggerTokens : null;
  const manualDraftTokens = /^\d+$/.test(String(draft.triggerTokens ?? "")) ? Number.parseInt(draft.triggerTokens, 10) : NaN;
  const manualTokens = Number.isInteger(manualDraftTokens) ? manualDraftTokens : null;
  const effectiveTokens = draft.triggerAuto ? autoTokens : manualTokens;
  const effectivePctText = triggerPercentText(effectiveTokens, windowTokens);
  const earlyTrigger = triggerIsEarly(effectiveTokens, windowTokens);
  const sliderValue = draft.triggerAuto ? 1 : Math.min(Math.max(1, manualTokens ?? 1), Math.max(1, safeMax));
  const statusTokens = draft.triggerAuto ? autoTokens : safeMax >= 1 ? sliderValue : manualTokens;
  const toggleManualTrigger = (manualOn) => {
    if (!manualOn) {
      setDraft({ triggerAuto: true });
      return;
    }
    setDraft({ triggerAuto: false, triggerTokens: autoTokens !== null ? String(autoTokens) : "" });
  };
  const customMappingOn = ["low", "medium", "high", "max"].some((tier) => String(draft.effortMap?.[tier] ?? "").trim() !== "");
  const toggleReviewControls = (next) => {
    setDraft(reviewTogglePatch(draft, next));
    if (!next) return;
    const scroll = () => {
      const block = reviewControlsRef.current;
      if (block !== null) block.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => requestAnimationFrame(scroll));
    else setTimeout(scroll, 0);
  };
  const toggleCustomMapping = (on) => {
    if (!on) {
      setDraft({ effortMap: { low: "", medium: "", high: "", max: "", xhigh: "" } });
      return;
    }
    const current = effortMapOf(draft.effortMap);
    if (["low", "medium", "high", "max"].some((tier) => current[tier] !== "")) {
      setDraft({ effortMap: { low: current.low, medium: current.medium, high: current.high, max: current.max, xhigh: "" } });
      return;
    }
    const suggestion = suggestedEffortMap(draft.model);
    const seeded = {};
    for (const tier of ["low", "medium", "high", "max"]) {
      seeded[tier] = suggestion[tier] !== tier ? suggestion[tier] : "";
    }
    setDraft({ effortMap: { ...seeded, xhigh: "" } });
  };
  return React.createElement(
    "div",
    { className: "qol" },
    React.createElement(
      "div",
      { className: "qol-headGroup" },
      React.createElement("h2", { className: "qol-title" }, t.title),
      React.createElement("p", { className: "qol-intro" }, t.intro)
    ),
    presetStatus,
    React.createElement(
      "div",
      { className: "qol-editor" },
      React.createElement(
        Field,
        { label: t.baseURL, help: t.baseURLHint },
        React.createElement(import_client.Input, { className: "qol-input", value: draft.baseURL, onChange: (e) => {
          setDraft({ baseURL: e.target.value });
        } })
      ),
      baseURLMissingV1(draft.baseURL) ? React.createElement("p", { className: "qol-warning", role: "note" }, t.baseURLV1Warning) : null,
      React.createElement(
        Field,
        { label: t.model, help: t.modelHint },
        React.createElement(import_client.Input, { className: "qol-input", value: draft.model, onChange: (e) => {
          setDraft({ model: e.target.value });
        } })
      ),
      // Official provider-editor pattern: extra provider fields live in a
      // folded Advanced settings section under the card's primary fields.
      React.createElement(
        "details",
        { className: "qol-fold" },
        React.createElement(
          "summary",
          { className: "qol-foldHead" },
          React.createElement("span", { className: "qol-foldTitle" }, t.advanced),
          React.createElement("span", { className: "qol-chevron", "aria-hidden": true }, "\u25B8")
        ),
        React.createElement(
          "div",
          { className: "qol-foldBody" },
          React.createElement(
            Field,
            { label: t.apiKey, help: t.apiKeyHint },
            // The eye toggle overlays the right edge of the key input
            // (close-aligned to the slot) and swaps between the open and
            // closed icons on click.
            React.createElement(
              "div",
              { style: { position: "relative" } },
              React.createElement(import_client.Input, {
                className: "qol-input",
                type: revealedKey ? "text" : "password",
                placeholder: t.apiKeyOptional,
                value: draft.apiKey,
                onChange: (e) => {
                  setDraft({ apiKey: e.target.value });
                },
                style: { paddingRight: 34 }
              }),
              React.createElement("button", {
                type: "button",
                title: revealedKey ? t.concealKey : t.revealKey,
                onClick: () => {
                  setRevealedKey((v) => !v);
                },
                style: {
                  position: "absolute",
                  right: 6,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--dsw-alias-label-tertiary)",
                  padding: 4,
                  display: "flex",
                  alignItems: "center"
                }
              }, revealedKey ? EYE_OPEN : EYE_CLOSED)
            )
          ),
          React.createElement(
            "div",
            { className: "qol-row2" },
            React.createElement(
              Field,
              { label: t.contextWindow },
              React.createElement(import_client.Input, { className: "qol-input", inputMode: "numeric", value: draft.contextWindow, onChange: digitsOnly((v) => {
                setDraft({ contextWindow: v });
              }) })
            ),
            React.createElement(
              Field,
              { label: t.maxTokens },
              React.createElement(import_client.Input, { className: "qol-input", inputMode: "numeric", value: draft.maxTokens, onChange: digitsOnly((v) => {
                setDraft({ maxTokens: v });
              }) })
            )
          ),
          // Thinking budget cap: sits below the window caps and above the
          // inline budgets it gates. ON sends the per-tier reasoning budget;
          // OFF omits only that cap while the selected effort name and thinking
          // remain active.
          React.createElement(
            "div",
            { className: "qol-field" },
            React.createElement(
              "div",
              { className: "qol-switchHead" },
              React.createElement(
                "span",
                { className: "qol-switchHeadLeft" },
                React.createElement("span", { className: "qol-switchLabel" }, t.effortControl),
                React.createElement(Help, { text: t.effortControlHint })
              ),
              React.createElement(import_client.Switch, {
                checked: draft.effortControl,
                onChange: (next) => {
                  setDraft({ effortControl: next });
                },
                label: t.effortControl
              })
            ),
            draft.effortControl ? null : React.createElement("p", { className: "qol-hint" }, t.effortControlOff)
          ),
          // Budget section: inline directly under the budget-cap switch (no
          // secondary fold). It hides when the cap is off, but the effort name
          // and manual mapping below stay active. Four exposed thinking tiers
          // only; the old xhigh slot is a hidden alias mirroring max. Defaults
          // follow 2048/4096/8192/16384 with the output cap raised to leave
          // the 8192 answer reserve under the top tier.
          budgetsActive ? React.createElement(
            "div",
            { className: "qol-subsection" },
            React.createElement("div", { className: "qol-subsectionTitle" }, t.thinking),
            React.createElement(
              "div",
              { className: "qol-row4" },
              ["low", "medium", "high", "max"].map(
                (effort) => React.createElement(
                  Field,
                  { key: effort, label: effort },
                  React.createElement(import_client.Input, { className: "qol-input", inputMode: "numeric", value: draft[effort], onChange: digitsOnly((v) => {
                    setDraft({ [effort]: v });
                  }) })
                )
              )
            )
          ) : null,
          // Manual effort mapping: inline after the budgets and always active,
          // even when the budget cap is off (the effort name is still sent).
          React.createElement(
            "div",
            { className: "qol-subsection" },
            React.createElement("div", { className: "qol-subsectionTitle" }, t.customMap),
            React.createElement(
              "div",
              { className: "qol-field" },
              React.createElement(
                "div",
                { className: "qol-switchHead" },
                React.createElement(
                  "span",
                  { className: "qol-switchHeadLeft" },
                  React.createElement("span", { className: "qol-switchLabel" }, t.customMapEnable),
                  React.createElement(Help, { text: t.customMapHint })
                ),
                React.createElement(import_client.Switch, {
                  checked: customMappingOn,
                  onChange: (next) => {
                    toggleCustomMapping(next);
                  },
                  label: t.customMapEnable
                })
              ),
              customMappingOn ? React.createElement(
                "div",
                { className: "qol-row4 qol-mapGrid" },
                ["low", "medium", "high", "max"].map(
                  (tier) => React.createElement(
                    Field,
                    { key: tier, label: tier },
                    React.createElement(import_client.Input, {
                      className: "qol-input qol-mapInput",
                      "aria-label": `${t.mapLevel} ${tier} ${t.mapSendAs}`,
                      value: draft.effortMap?.[tier] ?? "",
                      placeholder: tier,
                      onChange: (e) => {
                        setDraft({ effortMap: { ...draft.effortMap ?? {}, [tier]: e.target.value } });
                      }
                    })
                  )
                )
              ) : React.createElement("p", { className: "qol-hint qol-mapAuto" }, t.customMapAuto)
            )
          ),
          // Independent compaction trigger: absolute token count. Auto derives
          // it from this profile's own window/output geometry; manual is an
          // exact override in one field. Early (<50%) is a non-blocking yellow
          // note; only impossible geometry or an out-of-range manual value is
          // refused at save.
          React.createElement(
            "div",
            { className: "qol-field" },
            React.createElement(
              "div",
              { className: "qol-switchHead" },
              React.createElement(
                "span",
                { className: "qol-switchHeadLeft" },
                React.createElement("span", { className: "qol-switchLabel" }, t.compactTrigger),
                React.createElement(Help, { text: t.compactTriggerHint })
              ),
              React.createElement(import_client.Switch, {
                checked: draft.triggerAuto !== true,
                onChange: toggleManualTrigger,
                label: t.compactTriggerManual
              })
            ),
            draft.triggerAuto ? React.createElement(
              "div",
              { className: "qol-triggerAuto" },
              autoTokens === null ? React.createElement("p", { className: "qol-error", role: "alert" }, t.triggerNoRoom) : React.createElement(
                "div",
                { className: "qol-triggerStatusRow" },
                React.createElement(
                  "span",
                  { className: "qol-triggerStatusText" },
                  compactTokenStatus(autoTokens, windowTokens)
                )
              ),
              earlyTrigger ? React.createElement(
                "p",
                { className: "qol-warning", role: "note" },
                t.compactTriggerEarly.replace("{pct}", effectivePctText)
              ) : null
            ) : React.createElement(
              "div",
              { className: "qol-triggerManual" },
              safeMax >= 1 ? React.createElement(
                "div",
                { className: "qol-triggerStatusRow" },
                React.createElement(
                  "span",
                  { className: "qol-triggerStatusText" },
                  compactTokenStatus(statusTokens, windowTokens)
                ),
                React.createElement(
                  "span",
                  { className: "qol-triggerMaxNote" },
                  t.compactTriggerMax.replace("{max}", safeMax.toLocaleString("en-US"))
                )
              ) : React.createElement("p", { className: "qol-error", role: "alert" }, t.triggerNoRoom),
              safeMax >= 1 ? React.createElement("input", {
                className: "qol-slider",
                type: "range",
                min: 1,
                max: safeMax,
                step: 1,
                value: sliderValue,
                "aria-label": t.compactTriggerManual,
                onChange: (e) => {
                  setDraft({ triggerTokens: e.target.value });
                }
              }) : null,
              manualTokens !== null && safeMax >= 1 && manualTokens > safeMax ? React.createElement(
                "p",
                { className: "qol-error", role: "alert" },
                t.triggerTooHigh.replace("{max}", safeMax.toLocaleString("en-US"))
              ) : null,
              earlyTrigger ? React.createElement(
                "p",
                { className: "qol-warning", role: "note" },
                t.compactTriggerEarly.replace("{pct}", effectivePctText)
              ) : null
            )
          ),
          React.createElement(
            "div",
            { className: "qol-field" },
            React.createElement(
              "div",
              { className: "qol-switchHead" },
              React.createElement(
                "span",
                { className: "qol-switchHeadLeft" },
                React.createElement("span", { className: "qol-switchLabel" }, t.summarizeImages),
                React.createElement(Help, { text: t.summarizeHint })
              ),
              React.createElement(import_client.Switch, {
                checked: draft.images === "keep",
                onChange: (next) => {
                  setDraft({ images: next ? "keep" : "strip" });
                },
                label: t.summarizeImages
              })
            )
          ),
          React.createElement(
            "div",
            { className: "qol-row2" },
            React.createElement(
              Field,
              { label: t.keepTurns, help: t.keepTurnsHint },
              React.createElement(import_client.Input, { className: "qol-input", inputMode: "numeric", value: draft.keepTurns, onChange: digitsOnly((v) => {
                setDraft({ keepTurns: v });
              }) })
            ),
            React.createElement(
              Field,
              { label: t.toolChars },
              React.createElement(import_client.Input, { className: "qol-input", inputMode: "numeric", value: draft.toolChars, onChange: digitsOnly((v) => {
                setDraft({ toolChars: v });
              }) })
            )
          ),
          React.createElement(
            "div",
            {
              ref: reviewControlsRef,
              className: "qol-field qol-reviewField",
              "data-qol-review": true,
              "data-qol-review-active": draft.reviewEnabled === true
            },
            React.createElement(
              "div",
              { className: "qol-switchHead" },
              React.createElement(
                "span",
                { className: "qol-switchHeadLeft" },
                React.createElement("span", { className: "qol-switchLabel" }, t.experimentalReview),
                React.createElement(Help, { text: t.reviewEnableHint })
              ),
              React.createElement(import_client.Switch, {
                checked: draft.reviewEnabled === true,
                onChange: (next) => {
                  toggleReviewControls(next);
                },
                label: t.experimentalReview
              })
            ),
            draft.reviewEnabled === true ? React.createElement(
              "div",
              { className: "qol-reviewBody", "data-qol-review-controls": true },
              React.createElement(
                "div",
                { className: "qol-row2" },
                React.createElement(
                  Field,
                  { label: t.reviewMaxTokens, help: t.reviewMaxTokensHint },
                  React.createElement(import_client.Input, {
                    className: "qol-input",
                    inputMode: "numeric",
                    value: draft.reviewMaxTokens ?? "",
                    onChange: digitsOnly((v) => {
                      setDraft({ reviewMaxTokens: v });
                    })
                  })
                ),
                React.createElement(
                  Field,
                  { label: t.reviewEffort, help: t.reviewEffortHint },
                  React.createElement(
                    "div",
                    { className: "qol-selectWrap" },
                    React.createElement("select", {
                      className: "qol-select",
                      "aria-label": t.reviewEffort,
                      "data-qol-review-effort": draft.reviewEffort ?? "inherit",
                      value: draft.reviewEffort ?? "inherit",
                      onChange: (e) => {
                        setDraft({ reviewEffort: e.target.value });
                      }
                    }, REVIEW_EFFORTS.map((effort, index) => React.createElement("option", { key: effort, value: effort }, t.reviewEffortOptions[index]))),
                    React.createElement("span", { className: "qol-selectChevron", "aria-hidden": true }, "\u25BE")
                  )
                )
              )
            ) : null
          )
        )
      ),
      // Save errors stay inside the editing surface above the action row. Guard
      // refusals clear on any input change; remote/conflict errors ride until
      // the next save.
      state.error !== null || state.guardError !== null ? React.createElement("p", { className: "qol-error", role: "alert" }, state.error ?? state.guardError) : null,
      React.createElement(
        "div",
        { className: "qol-footer" },
        React.createElement(import_client.Button, { variant: "outline", disabled: state.busy, onClick: backToList }, t.cancel),
        React.createElement(import_client.Button, { variant: "primary", disabled: state.busy, onClick: () => {
          void doSave();
        } }, state.busy ? t.saving : t.save)
      )
    )
  );
}
function apply(ctx) {
  const locale = () => ctx.locale.getSnapshot().active === "zh" ? "zh" : "en";
  ctx.slots.inject("settings.section", () => ctx.slots.register(
    {
      name: "settings.section",
      id: "local-qol",
      order: 90,
      label: () => locale() === "en" ? "Local LLM" : "\u672C\u5730\u6A21\u578B",
      inject: () => ({
        hooks: { locale: ctx.locale },
        load: async () => {
          const response = await ctx.remote.settings.describe();
          if (response.ok !== true) return { ok: false, error: response.error.message };
          const view = response.value.namespaces.find((entry) => entry.ns === NS);
          if (view === void 0) return { ok: false, error: "ns-missing" };
          let agentPresets = null;
          try {
            const rosterService = typeof ctx.get === "function" ? ctx.get("remote.agentPresets") ?? ctx.get("remote.agent-presets") : void 0;
            if (rosterService !== void 0) {
              const roster = await rosterService.list();
              if (roster?.ok === true && Array.isArray(roster.value?.presets)) {
                const presets = roster.value.presets;
                const localRow = presets.find((row) => row?.id === PRESET_ID);
                const defaultRow = presets.find((row) => row?.isDefault === true);
                agentPresets = {
                  hasLocalPreset: localRow !== void 0,
                  localIsDefault: localRow?.isDefault === true,
                  defaultPreset: defaultRow?.id ?? null
                };
              }
            }
          } catch {
          }
          return { ok: true, value: view, agentPresets };
        },
        save: async (view, patch) => {
          const response = await ctx.remote.settings.update(NS, patch, view.revision);
          if (response.ok !== true) return { ok: false, code: response.error.code, error: response.error.message };
          try {
            const fresh = await ctx.remote.settings.describe();
            const row = fresh.ok === true ? fresh.value.namespaces.find((entry) => entry.ns === "agent-default-model") : void 0;
            if (typeof patch.model === "string" && row !== void 0 && row.value?.provider === NS && row.value.model !== patch.model) {
              await ctx.remote.settings.update("agent-default-model", { model: patch.model }, row.revision);
            }
          } catch {
          }
          return { ok: true, value: response.value };
        },
        remove: async (view, id) => {
          const response = await ctx.remote.settings.mutate(NS, [{ op: "unset", path: ["profiles", id] }], view.revision);
          if (response.ok !== true) return { ok: false, code: response.error.code, error: response.error.message };
          return { ok: true, value: response.value };
        }
      })
    },
    QwenLocalSectionEntry
  ));
}
function reviewControlsActive(draft) {
  const cap = String(draft?.reviewMaxTokens ?? "").trim();
  const capOn = /^\d+$/.test(cap) && Number.parseInt(cap, 10) > 0;
  const effort = draft?.reviewEffort ?? "inherit";
  return capOn || effort !== "inherit";
}
function reviewTogglePatch(draft, enabled) {
  if (!enabled) {
    return { reviewEnabled: false, reviewMaxTokens: "", reviewEffort: "inherit" };
  }
  const cap = String(draft?.reviewMaxTokens ?? "").trim();
  const hasCap = /^\d+$/.test(cap) && Number.parseInt(cap, 10) > 0;
  return hasCap ? { reviewEnabled: true } : { reviewEnabled: true, reviewMaxTokens: "4096" };
}
function draftNumberError(draft) {
  const positive = [
    draft.contextWindow,
    draft.maxTokens,
    draft.low,
    draft.medium,
    draft.high,
    draft.xhigh,
    draft.max,
    draft.defaultBudget
  ];
  if (positive.some((text) => /^\d+$/.test(String(text)) === false || Number.parseInt(text, 10) <= 0)) return "invalidNumber";
  const trims = [draft.keepTurns, draft.toolChars];
  if (trims.some((text) => /^\d+$/.test(String(text)) === false)) return "invalidTrim";
  const reviewCap = String(draft.reviewMaxTokens ?? "").trim();
  if (reviewCap !== "") {
    const parsed = /^\d+$/.test(reviewCap) ? Number.parseInt(reviewCap, 10) : NaN;
    if (!Number.isSafeInteger(parsed) || parsed < 0) return "invalidReviewMax";
  }
  if (draft.reviewEnabled === true && !reviewControlsActive(draft)) return "invalidReviewSetup";
  return null;
}
var name = "local-qol";
var inject = ["slots", "locale", "remote", "remote.settings"];

// src/client-entry.js
if (typeof document !== "undefined") {
  const existing = document.querySelector("style[data-dsh-qol]");
  if (existing !== null) {
    existing.textContent = client_default;
  } else {
    const style = document.createElement("style");
    style.setAttribute("data-dsh-qol", "");
    style.textContent = client_default;
    document.head.appendChild(style);
  }
}

    return module.exports;
  },
});
