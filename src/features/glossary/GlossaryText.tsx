import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { create } from 'zustand';
import { localizeDie } from '../../core/dice/dice';
import { glossaryMatcher, glossaryTerms, ruleLinkUrl, type GlossarySegment, type ResolvedTerm } from '../../core/profiles/glossary';
import { testMatcher, type TestRef, type TestSegment } from '../../core/profiles/poolTests';
import type { SystemProfile } from '../../core/profiles/types';
import { useOptionalCampaign } from '../campaign/CampaignContext';
import { useUi } from '../../core/ui/store';
import { useOwnPool } from '../dice/useOwnPool';
import './glossary.css';

/** Only one quick info is open at a time. */
const useOpenTerm = create<{ openId: string | null; setOpenId: (id: string | null) => void }>()((set) => ({
  openId: null,
  setOpenId: (openId) => set({ openId }),
}));

const matchers = new WeakMap<SystemProfile, Map<string, (text: string) => GlossarySegment[]>>();

function matcherFor(profile: SystemProfile, language: string): (text: string) => GlossarySegment[] {
  let byLanguage = matchers.get(profile);
  if (!byLanguage) {
    byLanguage = new Map();
    matchers.set(profile, byLanguage);
  }
  let matcher = byLanguage.get(language);
  if (!matcher) {
    matcher = glossaryMatcher(glossaryTerms(profile, language));
    byLanguage.set(language, matcher);
  }
  return matcher;
}

const testMatchers = new WeakMap<SystemProfile, Map<string, ((text: string) => TestSegment[]) | undefined>>();

function testMatcherFor(profile: SystemProfile, language: string, rules: boolean) {
  let known = testMatchers.get(profile);
  if (!known) {
    known = new Map();
    testMatchers.set(profile, known);
  }
  const key = `${language}:${rules}`;
  if (!known.has(key)) known.set(key, testMatcher(profile, language, rules));
  return known.get(key);
}

/**
 * R2: plain text in which the glossary terms of the profile are highlighted. Tapping a term
 * shows its short explanation and the search links of the profile (R3). In player mode a test such as
 * "Trickreiches Handwerk" shows the own character's values and gets the dice ready.
 * `rules`: the text is a rule text, so a style or skill on its own counts as well.
 */
export function GlossaryText({ text, rules = false }: { text: string; rules?: boolean }) {
  const { i18n } = useTranslation();
  const profile = useOptionalCampaign()?.profile;
  const hasPool = useOwnPool() !== null;
  const segments = useMemo(
    () => {
      if (!profile || !text) return [{ kind: 'text' as const, value: text }];
      const tests = hasPool ? testMatcherFor(profile, i18n.language, rules)?.(text) : undefined;
      const terms = matcherFor(profile, i18n.language);
      return (tests ?? [{ kind: 'text' as const, value: text }]).flatMap((s): (GlossarySegment | TestSegment)[] =>
        s.kind === 'text' ? terms(s.value) : [s],
      );
    },
    [profile, text, i18n.language, hasPool, rules],
  );
  if (!profile) return <>{text}</>;
  return (
    <>
      {segments.map((segment, index) =>
        segment.kind === 'text' ? (
          segment.value
        ) : segment.kind === 'test' ? (
          <TestTerm key={index} text={segment.value} test={segment.ref} />
        ) : (
          <GlossaryTerm key={index} text={segment.value} term={segment.term} profile={profile} />
        ),
      )}
    </>
  );
}

function GlossaryTerm({ text, term, profile }: { text: string; term: ResolvedTerm; profile: SystemProfile }) {
  const { t } = useTranslation();
  return (
    <TermButton text={text} title={term.term} color={term.color}>
        <>
          {term.short && <p className="small">{term.short}</p>}
          {profile.ruleLinks.length > 0 && (
            <div className="row">
              {profile.ruleLinks.map((link) => (
                <a
                  key={link.urlTemplate}
                  className="button button--small"
                  href={ruleLinkUrl(link, term.termIn(link.language ?? 'de'))}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {profile.ruleLinks.length > 1 ? t('glossary.searchAt', { label: link.label }) : t('glossary.search')} <Icon name="external" />
                </a>
              ))}
            </div>
          )}
        </>
    </TermButton>
  );
}

/** A test named in a text: how many dice the own character rolls for it, and a button that gets them ready. */
function TestTerm({ text, test }: { text: string; test: TestRef }) {
  const { t, i18n } = useTranslation();
  const profile = useOptionalCampaign()?.profile;
  const values = useOwnPool();
  const pickPool = useUi((s) => s.pickPool);
  const closeTerm = useOpenTerm((s) => s.setOpenId);
  const pool = profile?.dice.pool;
  if (!pool || !values) return text;
  const die = localizeDie(pool.poolDie, i18n.language);
  const skill = values.skills.find((x) => x.key === test.skill);
  const styles = test.style ? values.styles.filter((x) => x.key === test.style) : values.styles;
  const ready = (style: string, count: number) => {
    pickPool({ style, ...(test.skill ? { skill: test.skill } : {}) }, count);
    const ui = useUi.getState();
    // The dice are below the character; from everywhere else go to the dice.
    if (ui.playerTab !== 'character' || ui.entryId) ui.setPlayerTab('dice');
  };
  return (
    <TermButton text={text} title={[test.style && styles[0]?.label, skill?.label].filter(Boolean).join(' + ')} color="style">
        <>
          {skill && (
            <p className="small">
              {skill.level > 0 ? t('dice.skillBonus', { skill: skill.label, count: skill.level }) : t('dice.skillNone', { skill: skill.label })}
            </p>
          )}
          {!test.style && <p className="small">{t('dice.chooseStyle')}</p>}
          <div className="row">
            {styles.map((style) => (
              <button
                key={style.key}
                type="button"
                className="button button--small"
                disabled={style.level === 0}
                onClick={() => {
                  ready(style.key, style.level);
                  closeTerm(null);
                }}
              >
                <Icon name="dice" /> {style.label}: {style.level} {die}
              </button>
            ))}
          </div>
          <p className="muted small">{t('dice.readyHint')}</p>
        </>
    </TermButton>
  );
}

/** Marked word that opens a small popover with a title and `children`. */
function TermButton({
  text,
  title,
  color,
  children,
}: {
  text: string;
  title: string;
  color: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const id = useId();
  const openId = useOpenTerm((s) => s.openId);
  const setOpenId = useOpenTerm((s) => s.setOpenId);
  const button = useRef<HTMLButtonElement>(null);
  const open = openId === id;
  const onClose = (returnFocus: boolean) => {
    setOpenId(null);
    if (returnFocus) button.current?.focus();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className={`glossary-term glossary-term--${color}`}
        aria-expanded={open}
        aria-controls={open ? `${id}-pop` : undefined}
        aria-label={t('glossary.open', { term: text })}
        onClick={(event) => {
          // Inside a label or a summary the tap must not do anything else.
          event.preventDefault();
          event.stopPropagation();
          setOpenId(open ? null : id);
        }}
      >
        {text}
      </button>
      {open && (
        <GlossaryPopover id={`${id}-pop`} title={title} color={color} anchor={button} onClose={onClose}>
          {children}
        </GlossaryPopover>
      )}
    </>
  );
}

interface PopoverProps {
  id: string;
  title: string;
  color: string;
  anchor: React.RefObject<HTMLButtonElement | null>;
  onClose: (returnFocus: boolean) => void;
  children: ReactNode;
}

const POPOVER_WIDTH = 300;

function GlossaryPopover({ id, title, color, anchor, onClose, children }: PopoverProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });

  useLayoutEffect(() => {
    const rect = anchor.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(POPOVER_WIDTH, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const height = ref.current?.offsetHeight ?? 0;
    const below = rect.bottom + 6;
    const top = below + height > window.innerHeight - 8 && rect.top - height - 6 > 8 ? rect.top - height - 6 : below;
    setPosition({ top, left });
  }, [anchor]);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('a, button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close.current(true);
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!ref.current?.contains(target) && !anchor.current?.contains(target)) close.current(false);
    };
    const onScroll = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) close.current(false);
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [anchor]);

  return createPortal(
    <div
      ref={ref}
      id={id}
      role="dialog"
      aria-label={title}
      className="glossary-pop panel"
      style={position ? { top: position.top, left: position.left } : { visibility: 'hidden', top: 0, left: 0 }}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="glossary-pop__head">
        <strong className={`glossary-pop__term glossary-term--${color}`}>{title}</strong>
        <button
          type="button"
          className="button button--small button--ghost"
          aria-label={t('glossary.close')}
          title={t('glossary.close')}
          onClick={() => onClose(true)}
        >
          <Icon name="close" />
        </button>
      </div>
      {children}
    </div>,
    document.body,
  );
}
