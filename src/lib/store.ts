import { FinishId, SYSTEMS } from "@/data/systems";

export interface CartItem {
  key: string;
  systemId: string;
  finishId: FinishId;
}

type Listener = () => void;

class AppStore {
  private items: CartItem[] = [];
  private cartOpen = false;
  private preloaderDone = false;
  private listeners = new Set<Listener>();
  private openSystemHandler: ((systemId: string, finishId?: FinishId) => void) | null = null;
  private scrollToHandler: ((target: string | number, duration?: number) => void) | null = null;
  private slatsTransitionHandler: ((onCovered: () => void) => void) | null = null;

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  getItems() {
    return this.items;
  }

  isCartOpen() {
    return this.cartOpen;
  }

  isPreloaderDone() {
    return this.preloaderDone;
  }

  setPreloaderDone() {
    if (this.preloaderDone) return;
    this.preloaderDone = true;
    this.emit();
  }

  hasItem(systemId: string, finishId: FinishId) {
    const key = `${systemId}::${finishId}`;
    return this.items.some((i) => i.key === key);
  }

  addItem(systemId: string, finishId: FinishId) {
    const key = `${systemId}::${finishId}`;
    if (this.items.some((i) => i.key === key)) return;
    this.items = [...this.items, { key, systemId, finishId }];
    this.emit();
  }

  removeItem(key: string) {
    this.items = this.items.filter((i) => i.key !== key);
    this.emit();
  }

  clearItems() {
    this.items = [];
    this.emit();
  }

  getTotalPrice() {
    return this.items.reduce((sum, item) => {
      const sys = SYSTEMS.find((s) => s.id === item.systemId);
      return sum + (sys?.price ?? 0);
    }, 0);
  }

  openCart() {
    this.cartOpen = true;
    this.emit();
  }

  closeCart() {
    this.cartOpen = false;
    this.emit();
  }

  toggleCart() {
    this.cartOpen = !this.cartOpen;
    this.emit();
  }

  registerScrollTo(fn: (target: string | number, duration?: number) => void) {
    this.scrollToHandler = fn;
  }

  scrollTo(target: string | number, duration = 1.35) {
    if (this.scrollToHandler) {
      this.scrollToHandler(target, duration);
    } else if (typeof window !== "undefined") {
      if (typeof target === "number") {
        window.scrollTo({ top: target, behavior: "smooth" });
      } else {
        const el = document.querySelector(target);
        el?.scrollIntoView({ behavior: "smooth" });
      }
    }
  }

  registerOpenSystem(fn: (systemId: string, finishId?: FinishId) => void) {
    this.openSystemHandler = fn;
  }

  registerSlatsTransition(fn: (onCovered: () => void) => void) {
    this.slatsTransitionHandler = fn;
  }

  openSystemFromAnywhere(systemId: string, finishId?: FinishId) {
    const runJump = () => {
      const el = document.getElementById("systems");
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY + window.innerHeight * 0.25;
        window.scrollTo({ top, behavior: "auto" });
      }
      this.openSystemHandler?.(systemId, finishId);
    };

    if (this.slatsTransitionHandler) {
      this.slatsTransitionHandler(runJump);
    } else {
      runJump();
    }
  }
}

export const appStore = new AppStore();

