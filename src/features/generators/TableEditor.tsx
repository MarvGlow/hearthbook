import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { parseFormula } from '../../core/dice/dice';
import { newId } from '../../core/model/ids';
import type { RandomTable, RandomTableRow } from '../../core/model/types';
import {
  coverage,
  formatNumbers,
  fromEditableRow,
  parseRows,
  referencedTables,
  toEditableRow,
  unknownBrackets,
} from '../../core/tables/tables';
import { ConfirmDialog } from '../../core/ui/Dialog';
import { useCampaign } from '../campaign/CampaignContext';
import { DraftInput } from '../entries/blocks/DraftInput';
import { deleteTable, updateTable, type TableHome } from './tableRepo';
import { useTables } from './useTables';

const DEFAULT_DICE = 'W20';
const MAX_WEIGHT = 1000;

interface Props {
  table: RandomTable;
  /** null: a table of the profile, shown but not editable. */
  home: TableHome | null;
  onDeleted: () => void;
}

/** ZG1: rows with a weight, or with the numbers of a dice roll. Saves on leaving a field (G4). */
export function TableEditor({ table, home, onDeleted }: Props) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const { all, context } = useTables();
  const [adding, setAdding] = useState('');
  const [diceError, setDiceError] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const diceErrorId = useId();
  const editable = (row: RandomTableRow) => toEditableRow(row.text, context.lookup);

  if (!home) {
    return (
      <ul className="tables__preview">
        {table.rows.map((row) => (
          <li key={row.id}>
            {editable(row)}
            {(row.weight ?? 1) > 1 && <span className="muted small"> × {row.weight}</span>}
          </li>
        ))}
      </ul>
    );
  }

  const change = (next: (table: RandomTable) => RandomTable) => void updateTable(home, table.id, next);
  const changeRow = (id: string, next: (row: RandomTableRow) => RandomTableRow) =>
    change((tb) => ({ ...tb, rows: tb.rows.map((row) => (row.id === id ? next(row) : row)) }));
  // A library table can only point to tables that every campaign has.
  const targets = home.kind === 'library' ? all.filter((x) => !campaign.tables?.some((own) => own.id === x.id)) : all;
  const check = coverage(table);
  const usedIn = all.filter((x) => x.id !== table.id && referencedTables(x).includes(table.id));

  function setDice(on: boolean) {
    setDiceError(false);
    change((tb) => {
      if (!on) return { ...tb, dice: undefined };
      // Rows without numbers get the next free ones, so the table can be rolled right away.
      let last = 0;
      const rows = tb.rows.map((row) => {
        const from = row.from ?? last + 1;
        last = row.to ?? from;
        return { ...row, from };
      });
      return { ...tb, dice: DEFAULT_DICE, rows };
    });
  }

  function addRows() {
    const last = Math.max(0, ...table.rows.map((row) => row.to ?? row.from ?? 0));
    const rows = parseRows(adding, table.dice, last).map((row) => ({
      ...row,
      id: newId(),
      text: fromEditableRow(row.text, '', targets),
    }));
    if (rows.length === 0) return;
    setAdding('');
    change((tb) => ({ ...tb, rows: [...tb.rows, ...rows] }));
  }

  const numberField = (row: RandomTableRow, key: 'from' | 'to' | 'weight', label: string, value: number | undefined) => (
    <DraftInput
      className="input tables__number"
      type="number"
      inputMode="numeric"
      min={key === 'weight' ? 0 : 1}
      aria-label={label}
      value={value === undefined ? '' : String(value)}
      onCommit={(text) => {
        const n = Number.parseInt(text, 10);
        const next = Number.isFinite(n) ? Math.max(0, key === 'weight' ? Math.min(MAX_WEIGHT, n) : n) : undefined;
        changeRow(row.id, (r) => {
          const changed = { ...r, [key]: next };
          // A range of one number is stored without `to`; so is one whose start moved past its end.
          if ((changed.to ?? 0) <= (changed.from ?? 0)) delete changed.to;
          return changed;
        });
      }}
    />
  );

  return (
    <div className="stack">
      <label className="field">
        <span className="label">{t('tables.name')}</span>
        <DraftInput
          value={table.name}
          onCommit={(name) => {
            if (name.trim()) change((tb) => ({ ...tb, name }));
          }}
        />
      </label>
      <fieldset className="choice-group">
        <legend className="label">{t('tables.mode')}</legend>
        <label className="choice">
          <input type="radio" name="mode" checked={!table.dice} onChange={() => setDice(false)} />
          <span>{t('tables.byWeight')}</span>
        </label>
        <label className="choice">
          <input type="radio" name="mode" checked={!!table.dice} onChange={() => setDice(true)} />
          <span>{t('tables.byDice')}</span>
        </label>
        {table.dice && (
          <DraftInput
            className="input tables__dice"
            aria-label={t('tables.dice')}
            aria-invalid={diceError || undefined}
            aria-describedby={diceError ? diceErrorId : undefined}
            value={table.dice}
            onCommit={(dice) => {
              const valid = parseFormula(dice) !== null;
              setDiceError(!valid);
              if (valid) change((tb) => ({ ...tb, dice: dice.trim() }));
            }}
          />
        )}
      </fieldset>
      {diceError && (
        <p id={diceErrorId} className="small tables__error">
          {t('dice.invalid')}
        </p>
      )}
      {check && table.rows.length > 0 && check.missing.length > 0 && (
        <p className="small tables__error">{t('tables.missing', { numbers: formatNumbers(check.missing) })}</p>
      )}
      {check && check.double.length > 0 && (
        <p className="small tables__error">{t('tables.double', { numbers: formatNumbers(check.double) })}</p>
      )}
      {table.rows.length > 0 && (
        <ul className="plain-list tables__rows">
          {table.rows.map((row, index) => {
            const number = index + 1;
            const unknown = unknownBrackets(row.text);
            return (
              <li key={row.id} className="tables__row">
                {table.dice ? (
                  <>
                    {numberField(row, 'from', t('tables.from', { number }), row.from)}
                    <span aria-hidden="true">–</span>
                    {numberField(row, 'to', t('tables.to', { number }), row.to ?? row.from)}
                  </>
                ) : (
                  numberField(row, 'weight', t('tables.weight', { number }), row.weight ?? 1)
                )}
                <DraftInput
                  className="input tables__text"
                  aria-label={t('tables.rowText', { number })}
                  value={editable(row)}
                  onCommit={(text) =>
                    changeRow(row.id, ({ item: _item, ...r }) => ({ ...r, text: fromEditableRow(text, r.text, targets) }))
                  }
                />
                <button
                  type="button"
                  className="button button--small button--ghost"
                  aria-label={t('recap.removeItem', { text: editable(row) })}
                  title={t('common.remove')}
                  onClick={() => change((tb) => ({ ...tb, rows: tb.rows.filter((r) => r.id !== row.id) }))}
                >
                  <Icon name="close" />
                </button>
                {unknown.length > 0 && (
                  <span className="small tables__error tables__hint">{t('tables.unknown', { names: unknown.join(', ') })}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          addRows();
        }}
      >
        <label className="field">
          <span className="label">{t('tables.addRows')}</span>
          <textarea
            className="textarea"
            rows={3}
            value={adding}
            placeholder={t(table.dice ? 'tables.addPlaceholderDice' : 'tables.addPlaceholder')}
            onChange={(event) => setAdding(event.target.value)}
          />
        </label>
        <p className="muted small">{t('tables.syntax')}</p>
        <div className="row">
          <button type="submit" className="button button--small" disabled={!adding.trim()}>
            {t('common.add')}
          </button>
          <button type="button" className="button button--small button--ghost" onClick={() => setDeleting(true)}>
            {t('tables.delete')}
          </button>
        </div>
      </form>
      <ConfirmDialog
        open={deleting}
        title={t('tables.deleteTitle')}
        message={
          usedIn.length > 0
            ? t('tables.deleteUsed', { name: table.name, tables: usedIn.map((x) => x.name).join(', ') })
            : t('tables.deleteMessage', { name: table.name })
        }
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          onDeleted();
          void deleteTable(campaign.id, campaign.profileId, table);
        }}
      />
    </div>
  );
}
