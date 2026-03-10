"use client";

import { useState, cloneElement, isValidElement, type ReactElement } from "react";

interface TabPanelProps {
  id: string;
  label: string;
  active?: boolean;
  children: React.ReactNode;
}

export function TabPanel({ id, label, active, children }: TabPanelProps) {
  return (
    <div
      id={`panel-${id}`}
      role="tabpanel"
      aria-labelledby={`tab-${id}`}
      hidden={!active}
      className={active ? "block" : "hidden"}
    >
      {children}
    </div>
  );
}

interface TabsProps {
  defaultTab: string;
  onTabChange?: (id: string) => void;
  children: React.ReactNode;
}

export function Tabs({ defaultTab, onTabChange, children }: TabsProps) {
  const [activeId, setActiveId] = useState(defaultTab);

  const handleSelect = (id: string) => {
    setActiveId(id);
    onTabChange?.(id);
  };

  const panels = Array.isArray(children) ? children : [children];
  const tabPanels: ReactElement<TabPanelProps>[] = panels.filter(
    (child): child is ReactElement<TabPanelProps> => {
      if (!isValidElement(child) || typeof child.props !== "object" || child.props === null) return false;
      const props = child.props as Record<string, unknown>;
      return "id" in props && "label" in props;
    }
  );

  return (
    <div className="w-full">
      <div
        className="mb-4 flex gap-0 border-b border-[var(--border)]"
        role="tablist"
        aria-label="Normative documents"
      >
        {tabPanels.map((panel) => {
          const { id, label } = panel.props;
          const isActive = activeId === id;
          return (
            <button
              key={id}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`panel-${id}`}
              onClick={() => handleSelect(id)}
              className={`
                border-b-2 px-4 py-2.5 text-[13px] font-medium transition
                ${isActive
                  ? "border-[var(--accent)] text-[var(--foreground)]"
                  : "border-transparent text-[var(--muted)] hover:text-[var(--foreground)]"
                }
              `}
            >
              {label}
            </button>
          );
        })}
      </div>
      <div className="min-h-[20rem]">
        {tabPanels.map((panel) =>
          cloneElement(panel, { key: panel.props.id, active: activeId === panel.props.id } as Partial<TabPanelProps>)
        )}
      </div>
    </div>
  );
}

