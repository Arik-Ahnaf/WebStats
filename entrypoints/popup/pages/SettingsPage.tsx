import { useId, useState } from 'react';
import { ExcludedSiteRow } from '@/components/ExcludedSiteRow';
import { Header } from '@/components/Header';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Select } from '@/components/Select';
import { SettingCard } from '@/components/SettingCard';
import { TextInput } from '@/components/TextInput';
import { Toggle } from '@/components/Toggle';
import { normalizeDomain } from '@/utils/limits';
import { appSettings, themeOptions, type AppSettings } from '@/utils/mock-data';
import styles from './SettingsPage.module.css';

/**
 * General settings. UI only: changes live in component state and reset when
 * the popup closes, until storage is wired up.
 */
export function SettingsPage() {
  const ids = useId();
  const [settings, setSettings] = useState<AppSettings>(appSettings);
  const [domain, setDomain] = useState('');
  const [domainError, setDomainError] = useState(false);

  const update = (patch: Partial<AppSettings>) => setSettings((s) => ({ ...s, ...patch }));
  const { excludedSites } = settings;

  function addExcluded() {
    const normalized = normalizeDomain(domain);
    if (!normalized || excludedSites.includes(normalized)) {
      setDomainError(true);
      return;
    }
    update({ excludedSites: [...excludedSites, normalized] });
    setDomain('');
    setDomainError(false);
  }

  return (
    <div className={styles.page}>
      <Header />

      <div className={styles.content}>
        <h1 className={styles.title}>Settings</h1>
        <p className={styles.subtitle}>Make WebStats work the way you like.</p>

        <SettingCard
          className={styles.trackingCard}
          title="Enable tracking"
          description="Pause to stop recording browsing time."
          controlAlign="center"
          control={
            <Toggle
              checked={settings.trackingEnabled}
              onChange={(trackingEnabled) => update({ trackingEnabled })}
              aria-label="Enable tracking"
            />
          }
        />

        <SettingCard className={styles.card} title="Theme" description="Choose how WebStats looks.">
          <Select
            className={styles.themeSelect}
            value={settings.theme}
            options={themeOptions}
            onChange={(theme) => update({ theme })}
            aria-label="Theme"
          />
        </SettingCard>

        <SettingCard className={styles.card} title="Excluded websites" description="Sites on this list are never tracked.">
          <div className={styles.addRow}>
            <TextInput
              id={`${ids}-excluded`}
              value={domain}
              placeholder="example.com"
              invalid={domainError}
              autoComplete="off"
              spellCheck={false}
              aria-label="Website to exclude"
              onChange={(v) => {
                setDomain(v);
                setDomainError(false);
              }}
              onKeyDown={(e) => e.key === 'Enter' && addExcluded()}
            />
            <PrimaryButton size="small" className={styles.addButton} onClick={addExcluded}>
              + Add
            </PrimaryButton>
          </div>
          {domainError && (
            <p className={styles.error} role="alert">
              Enter a domain like example.com that isn't already excluded.
            </p>
          )}

          {excludedSites.length === 0 ? (
            <p className={styles.empty}>No excluded websites. Every site is tracked.</p>
          ) : (
            <ul className={styles.list}>
              {excludedSites.map((site) => (
                <ExcludedSiteRow
                  key={site}
                  domain={site}
                  onRemove={() => update({ excludedSites: excludedSites.filter((s) => s !== site) })}
                />
              ))}
            </ul>
          )}
        </SettingCard>
      </div>
    </div>
  );
}
