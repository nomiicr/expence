import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp, useData } from '@/state/app';
import { Badge, Button, Card, Divider, Header, IconBubble, ListItem, Row, Screen, SectionTitle, Txt } from '@/components/ui';
import { isSmsAvailable } from '@modules/sms-reader';
import { hasSmsPermission, requestSmsPermission, scanSenders, syncSms } from '@/lib/smsSync';
import { deleteExtraRule, getSetting, listExtraRules, listSenders, setSender } from '@/db/repo';
import type { SenderCandidate } from '@/lib/smsParser';
import { DAY_MS, formatDate, formatTime } from '@/lib/dates';

export default function SmsScreen() {
  const { db, palette, t, settings, afterChange } = useApp();
  const [perm, setPerm] = useState<boolean | null>(null);
  const [scanning, setScanning] = useState(false);
  const [candidates, setCandidates] = useState<SenderCandidate[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data } = useData(async (d) => ({
    senders: await listSenders(d),
    rules: await listExtraRules(d),
    lastSync: Number((await getSetting(d, 'sms_last_sync')) ?? 0),
  }));

  useEffect(() => {
    hasSmsPermission().then(setPerm);
  }, []);

  useEffect(() => {
    if (data) setSelected((s) => (s.size ? s : new Set(data.senders.filter((x) => x.enabled).map((x) => x.address))));
  }, [data]);

  async function allow() {
    const r = await requestSmsPermission();
    setPerm(r === 'granted');
    if (r === 'denied') setMsg(t('smsDenied'));
    if (r === 'granted') scan();
  }

  async function scan() {
    setScanning(true);
    setMsg(null);
    try {
      const c = await scanSenders();
      setCandidates(c);
      setSelected((prev) => {
        const next = new Set(prev);
        for (const x of c) if (x.suggested) next.add(x.address);
        return next;
      });
    } finally {
      setScanning(false);
    }
  }

  async function importSelected() {
    setBusy(true);
    try {
      const known = new Set([...(data?.senders ?? []).map((s) => s.address), ...(candidates ?? []).map((c) => c.address)]);
      for (const a of known) await setSender(db, a, selected.has(a));
      const n = await syncSms(db, { sinceMs: Date.now() - 185 * DAY_MS });
      setMsg(t('smsImported', { n }));
      await afterChange();
    } finally {
      setBusy(false);
    }
  }

  async function syncNow() {
    setBusy(true);
    try {
      const n = await syncSms(db);
      setMsg(t('smsImported', { n }));
      await afterChange();
    } finally {
      setBusy(false);
    }
  }

  function toggle(address: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(address)) n.delete(address);
      else n.add(address);
      return n;
    });
  }

  const list: { address: string; bankLike?: number; sample?: string; suggested?: boolean }[] =
    candidates ?? (data?.senders ?? []).map((s) => ({ address: s.address }));

  return (
    <Screen header={<Header title={t('smsTitle')} />} padBottom={40}>
      <Card style={{ gap: 10 }}>
        <Row gap={12}>
          <IconBubble name="shield-checkmark" color={palette.primary} />
          <Txt v="caption" muted style={{ flex: 1 }}>
            {t('smsIntro')}
          </Txt>
        </Row>
      </Card>

      {!isSmsAvailable ? (
        <Card>
          <Txt v="body" color={palette.warning}>
            {t('smsUnavailable')}
          </Txt>
        </Card>
      ) : perm === false ? (
        <Button title={t('smsAllow')} icon="lock-open" onPress={allow} />
      ) : (
        <Row gap={10}>
          <Button title={scanning ? t('smsScanning') : t('smsScan')} icon="scan" kind="soft" onPress={scan} disabled={scanning} style={{ flex: 1 }} />
          {data?.senders.some((s) => s.enabled) ? (
            <Button title={t('smsSyncNow')} icon="sync" kind="ghost" onPress={syncNow} disabled={busy} style={{ flex: 1 }} />
          ) : null}
        </Row>
      )}

      {data?.lastSync ? (
        <Txt v="caption" muted center>
          {t('smsLastSync', { time: `${formatDate(data.lastSync, settings.lang)} ${formatTime(data.lastSync)}` })}
        </Txt>
      ) : null}
      {msg ? (
        <Txt v="caption" color={palette.primary} center>
          {msg}
        </Txt>
      ) : null}
      {scanning || busy ? <ActivityIndicator color={palette.primary} /> : null}

      {list.length > 0 ? (
        <>
          <SectionTitle title={t('smsFound')} />
          <Card style={{ paddingVertical: 4 }}>
            {list.map((c, i) => {
              const on = selected.has(c.address);
              return (
                <View key={c.address}>
                  <Pressable onPress={() => toggle(c.address)} style={{ paddingVertical: 12 }}>
                    <Row gap={12} align="flex-start">
                      <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? palette.primary : palette.textMuted} />
                      <View style={{ flex: 1, gap: 4 }}>
                        <Row gap={8}>
                          <Txt v="body" bold num>
                            {c.address}
                          </Txt>
                          {c.suggested ? <Badge label={t('smsSuggested')} color={palette.primary} /> : null}
                        </Row>
                        {c.bankLike ? (
                          <Txt v="caption" muted>
                            {t('smsMessages', { n: c.bankLike })}
                          </Txt>
                        ) : null}
                        {c.sample ? (
                          <Txt v="label" muted lines={2} num style={{ textAlign: 'left', writingDirection: 'ltr' }}>
                            {c.sample}
                          </Txt>
                        ) : null}
                      </View>
                    </Row>
                  </Pressable>
                  {i < list.length - 1 ? <Divider /> : null}
                </View>
              );
            })}
          </Card>
          <Button title={t('smsImport', { n: selected.size })} icon="download" onPress={importSelected} disabled={busy || perm === false} />
        </>
      ) : candidates ? (
        <Txt v="caption" muted center>
          {t('smsNoneFound')}
        </Txt>
      ) : null}

      {data && data.rules.length > 0 ? (
        <>
          <SectionTitle title={t('extraRules')} />
          <Card style={{ paddingVertical: 4 }}>
            {data.rules.map((r) => (
              <ListItem
                key={r.id}
                icon="swap-horizontal"
                iconColor={palette.extra}
                title={r.label ?? r.counterpartyKey}
                right={
                  <Pressable
                    hitSlop={10}
                    onPress={async () => {
                      await deleteExtraRule(db, r.id);
                      await afterChange();
                    }}
                  >
                    <Ionicons name="close-circle" size={22} color={palette.textMuted} />
                  </Pressable>
                }
              />
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
