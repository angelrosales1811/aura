import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { tooltipPosition } from "../utils/tooltipPosition";

const TOOLTIP_SELECTOR = ".tooltip[data-tooltip]";

function findTrigger(target) {
  return target instanceof Element ? target.closest(TOOLTIP_SELECTOR) : null;
}

function containsRelatedTarget(trigger, target) {
  return target instanceof Node && trigger.contains(target);
}

function keepsFocusTooltip(trigger) {
  return (
    trigger.matches(":focus-visible") ||
    (trigger.dataset.tooltipFocus === "always" &&
      document.activeElement === trigger)
  );
}

export default function TooltipLayer() {
  const [active, setActive] = useState(null);
  const [position, setPosition] = useState(null);
  const triggerRef = useRef(null);
  const tooltipRef = useRef(null);
  const hideTimer = useRef(null);

  useEffect(() => {
    const cancelHide = () => window.clearTimeout(hideTimer.current);
    const hide = () => {
      cancelHide();
      triggerRef.current = null;
      setActive(null);
    };
    const show = (trigger) => {
      if (!trigger || trigger.disabled || !trigger.dataset.tooltip) return;
      cancelHide();
      triggerRef.current = trigger;
      setActive({ trigger, text: trigger.dataset.tooltip });
    };
    const scheduleHide = () => {
      cancelHide();
      hideTimer.current = window.setTimeout(() => {
        const trigger = triggerRef.current;
        if (
          trigger?.isConnected &&
          (trigger.matches(":hover") ||
            keepsFocusTooltip(trigger) ||
            tooltipRef.current?.matches(":hover"))
        ) {
          return;
        }
        hide();
      }, 120);
    };
    const onMouseOver = (event) => {
      const trigger = findTrigger(event.target);
      if (trigger && !containsRelatedTarget(trigger, event.relatedTarget)) {
        show(trigger);
      }
    };
    const onMouseOut = (event) => {
      const trigger = findTrigger(event.target);
      if (
        trigger &&
        trigger === triggerRef.current &&
        !containsRelatedTarget(trigger, event.relatedTarget)
      ) {
        scheduleHide();
      }
    };
    const onFocusIn = (event) => {
      const trigger = findTrigger(event.target);
      if (trigger && keepsFocusTooltip(trigger)) show(trigger);
    };
    const onFocusOut = (event) => {
      const trigger = findTrigger(event.target);
      if (trigger && trigger === triggerRef.current) scheduleHide();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") hide();
    };
    const onPointerDown = (event) => {
      if (!tooltipRef.current?.contains(event.target)) hide();
    };
    const onClick = (event) => {
      const trigger = findTrigger(event.target);
      if (
        trigger?.dataset.tooltipFocus === "always" &&
        document.activeElement === trigger
      ) {
        show(trigger);
      }
    };

    document.addEventListener("mouseover", onMouseOver);
    document.addEventListener("mouseout", onMouseOut);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("click", onClick);

    return () => {
      cancelHide();
      document.removeEventListener("mouseover", onMouseOver);
      document.removeEventListener("mouseout", onMouseOut);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("click", onClick);
    };
  }, []);

  useLayoutEffect(() => {
    if (!active || !tooltipRef.current) return undefined;
    const { trigger } = active;
    const update = () => {
      if (!trigger.isConnected || trigger.disabled || !tooltipRef.current) {
        triggerRef.current = null;
        setActive(null);
        return;
      }
      const anchor = trigger.getBoundingClientRect();
      if (
        !anchor.width ||
        !anchor.height ||
        anchor.bottom < 0 ||
        anchor.top > window.innerHeight ||
        anchor.right < 0 ||
        anchor.left > window.innerWidth
      ) {
        triggerRef.current = null;
        setActive(null);
        return;
      }
      setPosition(
        tooltipPosition(anchor, tooltipRef.current.getBoundingClientRect(), {
          width: window.innerWidth,
          height: window.innerHeight,
        }),
      );
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [active]);

  if (!active || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={tooltipRef}
      className="app-tooltip"
      aria-hidden="true"
      style={
        position
          ? { left: position.left, top: position.top }
          : { visibility: "hidden" }
      }
      onMouseEnter={() => window.clearTimeout(hideTimer.current)}
      onMouseLeave={() => {
        const trigger = triggerRef.current;
        if (trigger && !keepsFocusTooltip(trigger)) {
          triggerRef.current = null;
          setActive(null);
        }
      }}
    >
      {active.text}
    </div>,
    document.body,
  );
}
