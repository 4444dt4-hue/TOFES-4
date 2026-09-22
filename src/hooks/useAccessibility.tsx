import { useState, useEffect, useCallback } from 'react';

export interface AccessibilitySettings {
  highContrast: boolean;
  grayscale: boolean;
  fontSize: number;
  highlightLinks: boolean;
}

const defaultSettings: AccessibilitySettings = {
  highContrast: false,
  grayscale: false,
  fontSize: 100,
  highlightLinks: false,
};

const STORAGE_KEY = 'accessibilitySettings';

export const useAccessibility = () => {
  const [settings, setSettings] = useState<AccessibilitySettings>(() => {
    if (typeof window === 'undefined') return defaultSettings;
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : defaultSettings;
  });

  const applySettings = useCallback((newSettings: AccessibilitySettings) => {
    const html = document.documentElement;
    
    // High Contrast
    if (newSettings.highContrast) {
      html.classList.add('high-contrast');
    } else {
      html.classList.remove('high-contrast');
    }
    
    // Grayscale
    if (newSettings.grayscale) {
      html.classList.add('grayscale-mode');
    } else {
      html.classList.remove('grayscale-mode');
    }
    
    // Font Size
    html.classList.remove('font-size-90', 'font-size-100', 'font-size-110', 'font-size-120', 'font-size-130');
    html.classList.add(`font-size-${newSettings.fontSize}`);
    
    // Highlight Links
    if (newSettings.highlightLinks) {
      html.classList.add('highlight-links');
    } else {
      html.classList.remove('highlight-links');
    }
  }, []);

  useEffect(() => {
    applySettings(settings);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }, [settings, applySettings]);

  // Apply settings on initial load
  useEffect(() => {
    applySettings(settings);
  }, []);

  const updateSetting = <K extends keyof AccessibilitySettings>(
    key: K,
    value: AccessibilitySettings[K]
  ) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const increaseFontSize = () => {
    setSettings((prev) => ({
      ...prev,
      fontSize: Math.min(prev.fontSize + 10, 130),
    }));
  };

  const decreaseFontSize = () => {
    setSettings((prev) => ({
      ...prev,
      fontSize: Math.max(prev.fontSize - 10, 90),
    }));
  };

  const resetSettings = () => {
    setSettings(defaultSettings);
  };

  const toggleHighContrast = () => {
    setSettings((prev) => ({ ...prev, highContrast: !prev.highContrast }));
  };

  const toggleGrayscale = () => {
    setSettings((prev) => ({ ...prev, grayscale: !prev.grayscale }));
  };

  const toggleHighlightLinks = () => {
    setSettings((prev) => ({ ...prev, highlightLinks: !prev.highlightLinks }));
  };

  return {
    settings,
    updateSetting,
    increaseFontSize,
    decreaseFontSize,
    resetSettings,
    toggleHighContrast,
    toggleGrayscale,
    toggleHighlightLinks,
  };
};
