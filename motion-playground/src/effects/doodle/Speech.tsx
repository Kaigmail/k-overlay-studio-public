import type { EffectDef } from "../types";
import { DoodleArt } from "./shared";
import { DOODLE_DEFAULTS, doodleControls, type DoodleParams } from "./params";

export const doodleSpeechDef: EffectDef<DoodleParams> = {

  id: "doodle-speech", name: "对话气泡",
  addedAt: "2026-09-30",
  description: "对话气泡 · 说话、内心想法与强调",
  selfPosition: true, vTier: "half", tags: ["生长描画"],
  stylePack: { id: "doodle", component: "speech",
    variants: [{"label":"说话气泡","value":"talk"},{"label":"思考气泡","value":"thought"},{"label":"强调气泡","value":"shout"}],
    semanticHints: ["说","心想","提醒"] },
  defaults: {
    ...DOODLE_DEFAULTS, variant: "talk",
    title: "让想法说出来", text: "如果先试一次呢？", labels: "我|一个想法",
  },
  controls: [
    { key: "variant", label: "组件变体", type: "select", options: [{"label":"说话气泡","value":"talk"},{"label":"思考气泡","value":"thought"},{"label":"强调气泡","value":"shout"}] },
    ...doodleControls("speech"),
  ],
  Component: (props) => <DoodleArt component="speech" {...props} />,
};
