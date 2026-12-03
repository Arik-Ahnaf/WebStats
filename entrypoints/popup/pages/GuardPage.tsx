import { useId, useState } from 'react';
import { FieldLabel } from '@/components/FieldLabel';
import { GroupCard } from '@/components/GroupCard';
import { GuardModePicker } from '@/components/GuardModePicker';
import { Header } from '@/components/Header';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Select } from '@/components/Select';
import { SettingCard, SettingRow } from '@/components/SettingCard';
import { TextInput } from '@/components/TextInput';
import { Toggle } from '@/components/Toggle';
import { WebsiteLimitCard } from '@/components/WebsiteLimitCard';
import { useStoredSettings } from '@/hooks/useStoredSettings';
import { effectiveLimit, minuteOptions, normalizeDomain } from '@/utils/limits';
import { groupSuggestions, normalizeGuardSettings, type GuardSettings } from '@/utils/settings/guard';
import { restoreGuardState } from '@/utils/guard/state';
import { guardSettingsItem, guardStateItem } from '@/utils/settings/items';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import styles from './GuardPage.module.css';

/**
 * Attention Guard settings, saved to `browser.storage.local` on every change.
 * The background enforces them (`utils/guard/`): the switch applies at once
 * (turning it off asks first), Aggressive mode applies at once and Light mode
 * waits for the next daily reset, new or lower limits apply at once, and higher or removed limits wait
 * for the next daily reset.
 */
export function GuardPage() {
  const ids = useId();
  const [stored, setStored] = useStoredSettings(guardSettingsItem, normalizeGuardSettings);
  const [guardToday] = useStoredSettings(guardStateItem, restoreGuardState);
  const [confirmOff, setConfirmOff] = useState(false);

  const [groupName, setGroupName] = useState('');
  const [groupMinutes, setGroupMinutes] = useState('60');
  const [groupError, setGroupError] = useState(false);

  const [domain, setDomain] = useState('');
  const [siteMinutes, setSiteMinutes] = useState('30');
  const [siteGroup, setSiteGroup] = useState('');
  const [domainError, setDomainError] = useState(false);

  if (!stored) return null;
  const settings = stored;
  const { groups, sites, sharedLimitsEnabled } = settings;
  const update = (patch: Partial<GuardSettings>) => setStored((s) => ({ ...s, ...patch }));

  function addGroup() {
    const name = groupName.trim();
    if (!name || groups.some((g) => g.name.toLowerCase() === name.toLowerCase())) {
      setGroupError(true);
      return;
    }
    const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;
    update({ groups: [...groups, { id, name, minutes: Number(groupMinutes), enabled: true }] });
    setGroupName('');
    setGroupError(false);
  }

  function addWebsite() {
    const normalized = normalizeDomain(domain);
    if (!normalized || sites.some((s) => s.domain === normalized)) {
      setDomainError(true);
      return;
    }
    update({
      sites: [
        ...sites,
        { domain: normalized, minutes: siteMinutes === '' ? null : Number(siteMinutes), groupId: siteGroup || null },
      ],
    });
    setDomain('');
    setSiteGroup('');
    setSiteMinutes('30');
    setDomainError(false);
  }

  const groupById = new Map(groups.map((g) => [g.id, g]));
  const groupOptions = groups.map((g) => ({ value: g.id, label: g.name }));

  const renderSite = (site: GuardSettings['sites'][number]) => {
    const group = site.groupId ? groupById.get(site.groupId) : undefined;
    return (
      <WebsiteLimitCard
        key={site.domain}
        domain={site.domain}
        minutes={site.minutes}
        groupName={group?.name}
        limit={effectiveLimit(site.minutes, group, sharedLimitsEnabled)}
        onSave={(minutes) =>
          update({ sites: sites.map((s) => (s.domain === site.domain ? { ...s, minutes } : s)) })
        }
        onRemove={() => update({ sites: sites.filter((s) => s.domain !== site.domain) })}
      />
    );
  };

  return (
    <div className={styles.page}>
      <Header />

      <div className={styles.content}>
        <h1 className={styles.title}>Attention Guard</h1>
        <p className={styles.subtitle}>Set boundaries that work for you.</p>

        <SettingCard
          className={styles.enableCard}
          title="Enable guard"
          description="Turn configured limits on or off."
          control={
            <Toggle
              checked={settings.enabled}
              onChange={(enabled) => (enabled ? update({ enabled }) : setConfirmOff(true))}
              aria-label="Enable guard"
            />
          }
        >
          <GuardModePicker
            value={settings.mode}
            disabled={!settings.enabled}
            onChange={(mode) => update({ mode })}
            note={
              settings.enabled && settings.mode === 'light' && guardToday?.mode === 'aggressive'
                ? 'Light mode starts after the next daily reset. Aggressive stays on until then.'
                : undefined
            }
          />
          {confirmOff && (
            <ConfirmDialog
              title="Turn off Attention Guard?"
              message="Your limits stop protecting your time right away. Only turn the guard off if it is absolutely necessary."
              cancelLabel="Keep guard on"
              confirmLabel="Turn off anyway"
              onCancel={() => setConfirmOff(false)}
              onConfirm={() => {
                setConfirmOff(false);
                update({ enabled: false });
              }}
            />
          )}
        </SettingCard>

        <SettingCard className={styles.sharedCard} title="Shared limits">
          <SettingRow
            label="Enable shared limits"
            description="Apply limits to grouped websites."
            control={
              <Toggle
                checked={sharedLimitsEnabled}
                onChange={(on) => update({ sharedLimitsEnabled: on })}
                aria-label="Enable shared limits"
              />
            }
          />
          <div className={styles.groupForm}>
            <FieldLabel htmlFor={`${ids}-group`}>Group</FieldLabel>
            <FieldLabel htmlFor={`${ids}-group-minutes`}>Minutes</FieldLabel>
            <TextInput
              id={`${ids}-group`}
              value={groupName}
              placeholder="Groups"
              suggestions={groupSuggestions.filter((n) => !groups.some((g) => g.name === n))}
              invalid={groupError}
              disabled={!sharedLimitsEnabled}
              onChange={(v) => {
                setGroupName(v);
                setGroupError(false);
              }}
              onKeyDown={(e) => e.key === 'Enter' && addGroup()}
            />
            <Select
              id={`${ids}-group-minutes`}
              value={groupMinutes}
              options={minuteOptions()}
              disabled={!sharedLimitsEnabled}
              onChange={setGroupMinutes}
            />
          </div>
          <PrimaryButton
            size="small"
            className={styles.addGroup}
            disabled={!sharedLimitsEnabled}
            onClick={addGroup}
          >
            Add group
          </PrimaryButton>
        </SettingCard>

        <SettingCard className={styles.addCard} title="Add a website">
          <FieldLabel htmlFor={`${ids}-domain`} size={11} className={styles.domainLabel}>
            Website domain
          </FieldLabel>
          <TextInput
            id={`${ids}-domain`}
            value={domain}
            placeholder="example.com"
            invalid={domainError}
            autoComplete="off"
            spellCheck={false}
            onChange={(v) => {
              setDomain(v);
              setDomainError(false);
            }}
            onKeyDown={(e) => e.key === 'Enter' && addWebsite()}
          />
          {domainError && (
            <p className={styles.error} role="alert">
              Enter a domain like example.com that isn't already added.
            </p>
          )}
          <FieldLabel htmlFor={`${ids}-site-minutes`} className={styles.minutesLabel}>
            Individual minutes (overrides group limit)
          </FieldLabel>
          <Select
            id={`${ids}-site-minutes`}
            value={siteMinutes}
            options={minuteOptions()}
            placeholder={siteGroup ? 'Group limit' : undefined}
            onChange={setSiteMinutes}
          />
          <div className={styles.addRow}>
            <FieldLabel htmlFor={`${ids}-site-group`} className={styles.assignLabel}>
              Assign to group
            </FieldLabel>
            <PrimaryButton size="small" className={styles.addSite} onClick={addWebsite}>
              + Add website
            </PrimaryButton>
            <Select
              id={`${ids}-site-group`}
              value={siteGroup}
              placeholder="Groups"
              options={groupOptions}
              onChange={(groupId) => {
                setSiteGroup(groupId);
                // Without a group the site needs its own limit.
                if (!groupId && siteMinutes === '') setSiteMinutes('30');
              }}
            />
          </div>
        </SettingCard>

        <div className={styles.listHead}>
          <h2 className={styles.listTitle}>Your websites</h2>
          <span className={styles.listCount}>{sites.length} added</span>
        </div>

        {sites.length === 0 && <p className={styles.empty}>No websites yet. Add one above to set a limit.</p>}

        {sites.length > 0 && (
          <>
            <h3 className={styles.sectionLabel}>Individual sites</h3>
            <div className={styles.stack}>{sites.map(renderSite)}</div>
          </>
        )}

        {groups.length > 0 && (
          <>
            <h3 className={`${styles.sectionLabel} ${styles.groupsLabel}`}>Groups</h3>
            <div className={styles.stack}>
              {groups.map((group) => (
                <GroupCard
                  key={group.id}
                  name={group.name}
                  minutes={group.minutes}
                  websiteCount={sites.filter((s) => s.groupId === group.id).length}
                  enabled={group.enabled}
                  onToggle={() =>
                    update({ groups: groups.map((g) => (g.id === group.id ? { ...g, enabled: !g.enabled } : g)) })
                  }
                  onRemove={() =>
                    update({
                      groups: groups.filter((g) => g.id !== group.id),
                      sites: sites.map((s) => (s.groupId === group.id ? { ...s, groupId: null } : s)),
                    })
                  }
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
