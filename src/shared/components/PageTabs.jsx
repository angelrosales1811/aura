import { useId, useState } from "react";

export default function PageTabs({ tabs = [], activeTab, onChange, idPrefix }) {
  const [uncontrolledActiveTab, setUncontrolledActiveTab] = useState(
    activeTab ?? tabs[0]?.id ?? "",
  );
  const generatedId = useId();
  const tabIdPrefix = idPrefix ?? generatedId;
  const isControlled = activeTab !== undefined;
  const requestedActiveTab = isControlled ? activeTab : uncontrolledActiveTab;
  const selectedTab = tabs.some((tab) => tab.id === requestedActiveTab)
    ? requestedActiveTab
    : (tabs[0]?.id ?? "");

  if (tabs.length === 0) {
    return null;
  }

  const handleTabChange = (tabId) => {
    if (!isControlled) {
      setUncontrolledActiveTab(tabId);
    }

    onChange?.(tabId);
  };

  return (
    <div className="tabs page-tabs" role="tablist" aria-label="Secciones">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          id={`${tabIdPrefix}-tab-${tab.id}`}
          className="tab page-tab"
          type="button"
          role="tab"
          aria-selected={selectedTab === tab.id}
          aria-controls={`${tabIdPrefix}-panel`}
          onClick={() => handleTabChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
