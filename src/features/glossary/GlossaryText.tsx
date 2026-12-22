import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { create } from 'zustand';
import { glossaryMatcher, glossaryTerms, ruleLinkUrl, type GlossarySegment, type ResolvedTerm } from '../../core/profiles/glossary';
import type { SystemProfile } from '../../core/profiles/types';
import { useOptionalCampaign } from '../campaign/CampaignContext';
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

/**
 * R2: plain text in which the glossary terms of the profile are highlighted. Tapping a term
 * shows its short explanation and the search links of the profile (R3).
 */
export function GlossaryText({ text }: { text: string }) {
  const { i18n } = useTranslation();
  const profile = useOptionalCampaign()?.profile;
  const segments = useMemo(
    () => (profile && text ? matcherFor(profile, i18n.language)(text) : [{ kind: 'text' as const, value: text }]),
    [profile, text, i18n.language],
  );
  if (!profile) return <>{text}</>;
  return (
    <>
      {segments.map((segment, index) =>
        segment.kind === 'text' ? segment.value : <GlossaryTerm key={index} text={segment.value} term={segment.term} profile={profile} />,
      )}
    </>
  );
}

function GlossaryTerm({ text, term, profile }: { text: string; term: ResolvedTerm; profile: SystemProfile }) {
  const { t } = useTranslation();
  const id = useId();
  const openId = useOpenTerm((s) => s.openId);
  const setOpenId = useOpenTerm((s) => s.setOpenId);
  const button = useRef<HTMLButtonElement>(null);
  const open = openId === id;

  return (
    <>
      <button
        ref={button}
        type="button"
        className={`glossary-term glossary-term--${term.color}`}
        aria-expanded={open}
        aria-controls={open ? `${id}-pop` : undefined}
        aria-label={t('glossary.open', { term: text })}
        onClick={(event) => {
          event.stopPropagation();
          setOpenId(open ? null : id);
        }}
      >
        {text}
      </button>
      {open && (
        <GlossaryPopover
          id={`${id}-pop`}
          term={term}
          profile={profile}
          anchor={button}
          onClose={(returnFocus) => {
            setOpenId(null);
            if (returnFocus) button.current?.focus();
          }}
        />
      )}
    </>
  );
}

interface PopoverProps {
  id: string;
  term: ResolvedTerm;
  profile: SystemProfile;
  anchor: React.RefObject<HTMLButtonElement | null>;
  onClose: (returnFocus: boolean) => void;
}

const POPOVER_WIDTH = 300;

function GlossaryPopover({ id, term, profile, anchor, onClose }: PopoverProps) {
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

  const links: ReactNode = profile.ruleLinks.map((link) => (
    <a
      key={link.urlTemplate}
      className="button button--small"
      href={ruleLinkUrl(link, term.termIn(link.language ?? 'de'))}
      target="_blank"
      rel="noopener noreferrer"
    >
      {profile.ruleLinks.length > 1 ? t('glossary.searchAt', { label: link.label }) : t('glossary.search')} <Icon name="external" />
    </a>
  ));

  return createPortal(
    <div
      ref={ref}
      id={id}
      role="dialog"
      aria-label={term.term}
      className="glossary-pop panel"
      style={position ? { top: position.top, left: position.left } : { visibility: 'hidden', top: 0, left: 0 }}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="glossary-pop__head">
        <strong className={`glossary-pop__term glossary-term--${term.color}`}>{term.term}</strong>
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
      {term.short && <p className="small">{term.short}</p>}
      {profile.ruleLinks.length > 0 && <div className="row">{links}</div>}
    </div>,
    document.body,
  );
}
