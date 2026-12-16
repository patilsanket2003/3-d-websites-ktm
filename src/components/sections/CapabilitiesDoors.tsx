"use client";

import React, { useRef, useState } from "react";
import { CAPABILITY_DOORS, SYSTEMS } from "@/data/systems";
import { appStore } from "@/lib/store";
import { isTouchDevice } from "@/lib/scroll";
import { Button } from "../ui/Button";
import "./CapabilitiesDoors.css";

export function CapabilitiesDoors() {
  const [openIndex, setOpenIndex] = useState(2); // Enduro open by default
  const [selectedModelByDoor, setSelectedModelByDoor] = useState<Record<string, string>>({});
  const hoverTimerRef = useRef<number>(0);

  const handleEnter = (idx: number) => {
    if (isTouchDevice()) return;
    window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => {
      setOpenIndex(idx);
    }, 90);
  };

  const handleLeave = () => {
    window.clearTimeout(hoverTimerRef.current);
  };

  return (
    <section id="capabilities" data-section className="doors-section">
      <div className="doors-row" onMouseLeave={handleLeave}>
        {CAPABILITY_DOORS.map((door, idx) => {
          const isOpen = openIndex === idx;
          const models = door.systemIds
            .map((id) => SYSTEMS.find((s) => s.id === id))
            .filter(Boolean);
          const activeModelId = selectedModelByDoor[door.id] ?? models[0]?.id ?? SYSTEMS[0].id;
          const activeModel = SYSTEMS.find((s) => s.id === activeModelId) ?? SYSTEMS[0];
          const primaryId = door.systemIds[0] ?? SYSTEMS[0].id;

          return (
            <article
              key={door.id}
              className={`door-item ${isOpen ? "is-open" : ""}`}
              onMouseEnter={() => handleEnter(idx)}
              onClick={() => setOpenIndex(idx)}
            >
              <div className="door-inner">
                <div className="door-closed-label">{door.name}</div>

                <div className="door-print-art">
                  <img
                    src={`/bikes/${primaryId}.webp?v=3`}
                    alt=""
                    aria-hidden="true"
                    className="door-print-img"
                  />
                </div>

                <div className="door-open-content">
                  <h2 className="door-open-title">{door.name}</h2>

                  <div className="door-open-body">
                    <div className="door-copy-col">
                      <p className="door-line">{door.line}</p>

                      <div className="door-models">
                        {models.map((m) =>
                          m ? (
                            <button
                              key={m.id}
                              type="button"
                              className={`door-model-btn ${
                                activeModelId === m.id ? "is-active" : ""
                              }`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedModelByDoor((prev) => ({
                                  ...prev,
                                  [door.id]: m.id,
                                }));
                              }}
                            >
                              <div className="door-model-name">{m.name}</div>
                              <div className="door-model-price">{m.priceFormatted}</div>
                            </button>
                          ) : null
                        )}
                      </div>

                      <Button
                        label="Configure"
                        variant="dark"
                        onClick={(e) => {
                          e.stopPropagation();
                          appStore.openSystemFromAnywhere(activeModelId);
                        }}
                      />
                    </div>

                    <div className="door-visual-col">
                      <img
                        src={`/bikes/${activeModel.id}.webp?v=3`}
                        alt={activeModel.name}
                        className="door-svg-stage"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
