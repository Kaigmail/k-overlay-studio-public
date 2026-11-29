import { stageSize, StageRatioContext, useStageRatio } from "../stage";
import type { CSSProperties } from "react";
import { CardElapsedMsContext } from "./previewClock";
import type { EffectDef } from "./types";

/** Preserve the stage containing block and isolate the imported HUD rules. */
export function withLibraryCard<P>(definition: EffectDef<P>): EffectDef<P> {
  const Card = definition.Component;
  const fullFrame = definition.fn === "camera" || (definition.movable === false && definition.scalable === false);
  return {
    ...definition,
    Component(props) {
      const ratio = useStageRatio();
      const { w, h } = stageSize(ratio);
      const { __t: time, __start: start = 0 } = props.params as { __t?: number; __start?: number };
      const elapsedMs = time === undefined ? null : Math.max(0, time - start) * 1000;
      return (
        <div data-library-card={definition.id} data-library-full-frame={fullFrame ? "" : undefined} style={{
          display: "contents",
          "--stage-w": w + "px",
          "--stage-h": h + "px",
        } as CSSProperties}>
          <StageRatioContext.Provider value={ratio}>
            <CardElapsedMsContext.Provider value={elapsedMs}><Card {...props} /></CardElapsedMsContext.Provider>
          </StageRatioContext.Provider>
        </div>
      );
    },
  };
}
