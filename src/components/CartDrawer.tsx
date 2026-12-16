"use client";

import React, { useEffect, useRef, useState } from "react";
import { FINISHES, SYSTEMS } from "@/data/systems";
import { appStore, CartItem } from "@/lib/store";
import { Odometer } from "./ui/Odometer";
import { Button, IconButton } from "./ui/Button";
import "./CartDrawer.css";

function formatInr(amount: number): string {
  return "₹" + amount.toLocaleString("en-IN");
}

export function CartDrawer() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CartItem[]>([]);
  const [booked, setBooked] = useState(false);

  useEffect(() => {
    const sync = () => {
      setOpen(appStore.isCartOpen());
      setItems([...appStore.getItems()]);
    };
    sync();
    return appStore.subscribe(sync);
  }, []);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) dlg.showModal();
      document.body.classList.add("scroll-locked");
      setBooked(false);
    } else {
      if (dlg.open) dlg.close();
      document.body.classList.remove("scroll-locked");
    }
  }, [open]);

  const total = appStore.getTotalPrice();

  return (
    <dialog
      ref={dialogRef}
      className="cart-dialog"
      aria-label="Garage cart"
      onCancel={(e) => {
        e.preventDefault();
        appStore.closeCart();
      }}
    >
      <div className="cart-head">
        <h2 className="cart-title">Your Garage</h2>
        <IconButton dark aria-label="Close cart" onClick={() => appStore.closeCart()}>
          ✕
        </IconButton>
      </div>

      {items.length === 0 ? (
        <div className="cart-empty">
          <p>Nothing here yet. Pick a bike, choose its finish and add it.</p>
          <Button
            label="Choose a bike"
            variant="orange"
            onClick={() => {
              appStore.closeCart();
              appStore.scrollTo("#systems", 1.3);
            }}
          />
        </div>
      ) : (
        <div className="cart-items">
          {items.map((item) => {
            const bike = SYSTEMS.find((s) => s.id === item.systemId);
            const fin = FINISHES.find((f) => f.id === item.finishId);
            if (!bike || !fin) return null;

            return (
              <div key={item.key} className="cart-item">
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <img
                    src={`/bikes/${bike.id}.webp?v=3`}
                    alt={bike.name}
                    style={{
                      width: 64,
                      height: 50,
                      objectFit: "contain",
                      flexShrink: 0,
                      filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.45))",
                    }}
                  />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 15 }}>{bike.name}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--steel)" }}>
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 3,
                          background: fin.swatchHex,
                          border: "1px solid rgba(255,255,255,0.3)",
                          display: "inline-block",
                        }}
                      />
                      <span>{fin.name}</span>
                    </div>
                    <div className="cart-item-actions">
                      <button
                        type="button"
                        onClick={() => {
                          appStore.closeCart();
                          appStore.openSystemFromAnywhere(bike.id, fin.id);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="is-remove"
                        onClick={() => appStore.removeItem(item.key)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{bike.priceFormatted}</div>
              </div>
            );
          })}
        </div>
      )}

      {items.length > 0 && (
        <div className="cart-foot">
          {booked && (
            <div className="cart-toast">
              Test ride & showroom reservation staged for {items.length} bike
              {items.length > 1 ? "s" : ""} at MG Road, Bengaluru!
            </div>
          )}
          <div className="cart-total-row">
            <span style={{ fontSize: 14, color: "var(--steel)", fontWeight: 600 }}>Total</span>
            <Odometer value={formatInr(total)} />
          </div>
          <Button
            label={booked ? "Reservation staged ✓" : "Book showroom test ride"}
            variant="orange"
            halo
            onClick={() => setBooked(true)}
          />
        </div>
      )}
    </dialog>
  );
}
