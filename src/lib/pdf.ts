import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { Language, TFunction } from '@/i18n';
import { lightColors } from '@/theme/tokens';
import { fuelReadings, litersOf, type FuelReading } from './fuel';
import { fluidRule, sortFluids } from './fluids';
import { formatDecimal } from './format';
import { fluidLabel, gradeLabel, quantityLabel, ruleLabel, serviceLabel, severityLabel, statusLabel, reminderStateLabel } from './labels';
import { reminderStatus } from './reminders';
import { costByType, totalSpent } from './stats';
import type { Formatters } from './useFormat';
import { FLUID_TYPES } from './types';
import type { Fluid, FuelLog, Issue, MileageLog, Note, ReminderRule, ServiceRecord, Vehicle } from './types';

export interface PdfGarage {
  vehicles: Vehicle[];
  services: ServiceRecord[];
  reminders: ReminderRule[];
  issues: Issue[];
  notes: Note[];
  mileageLogs: MileageLog[];
  fuelLogs: FuelLog[];
  fluids: Fluid[];
}

export interface PdfLocale {
  t: TFunction;
  f: Formatters;
  language: Language;
}

/** A4 at 72 PPI. expo-print defaults to US Letter; this garage's default currency is EGP. */
const PAGE = { width: 595, height: 842 };

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Everything interpolated into the document is user data. All of it goes through here. */
function esc(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** Preserves the line breaks somebody typed into a note, without letting markup through. */
function escMultiline(value: unknown): string {
  return esc(value).replace(/\r?\n/g, '<br>');
}

/** The empty-cell mark. A middot, never a dash: DESIGN.md bans both dash widths. */
const DASH = '·';

function styles(isRTL: boolean): string {
  const c = lightColors;
  // System faces, deliberately. The app's own Cairo and IBM Plex Sans Arabic
  // live in the native text system, which a print WebView cannot reach, and
  // inlining a 300KB font as base64 per document costs more than it returns for
  // a page that is going to be read once and filed.
  const latin = `-apple-system, "Helvetica Neue", Roboto, "Segoe UI", system-ui, sans-serif`;
  const arabic = `"SF Arabic", "Geeza Pro", "Noto Naskh Arabic", "Droid Arabic Naskh", "Segoe UI", system-ui, sans-serif`;
  return `
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ${isRTL ? arabic : latin};
      color: ${c.text};
      background: ${c.bg};
      font-size: 10pt;
      line-height: 1.5;
      -webkit-text-size-adjust: 100%;
    }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .ltr { direction: ltr; unicode-bidi: isolate; }

    .cover { padding: 24pt 0 32pt; border-bottom: 2pt solid ${c.text}; margin-bottom: 20pt; }
    .wordmark {
      font-size: 9pt; letter-spacing: ${isRTL ? '0' : '0.18em'};
      text-transform: ${isRTL ? 'none' : 'uppercase'};
      color: ${c.accentText}; margin: 0 0 6pt;
    }
    .cover h1 { font-size: 30pt; line-height: 1.15; margin: 0 0 10pt; font-weight: 700; }
    .cover .meta { color: ${c.textSecondary}; font-size: 10pt; margin: 0; }
    .cover .counts { margin-top: 14pt; color: ${c.textSecondary}; font-size: 10pt; }

    .car { page-break-before: always; break-before: page; }
    .car:first-of-type { page-break-before: avoid; break-before: auto; }
    .car > header { border-bottom: 1pt solid ${c.text}; padding-bottom: 8pt; margin-bottom: 14pt; }
    .car h2 { font-size: 20pt; margin: 0; font-weight: 700; }
    .car .sub { color: ${c.textSecondary}; font-size: 10pt; margin: 2pt 0 0; }

    section { margin: 0 0 16pt; page-break-inside: auto; }
    section > h3 {
      font-size: 8.5pt; letter-spacing: ${isRTL ? '0' : '0.14em'};
      text-transform: ${isRTL ? 'none' : 'uppercase'};
      color: ${c.accentText}; margin: 0 0 5pt; font-weight: 600;
    }
    section > h3 + * { border-top: 1pt solid ${c.hairline}; padding-top: 7pt; }

    table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
    thead { display: table-header-group; }
    /* Gutters are logical, never the physical four-value shorthand. CSS does
       not mirror padding-right under dir="rtl", so a shorthand gutter would
       land on the start side in Arabic and let the columns collide on the end
       side, and it would quietly defeat the padding-inline-end override below. */
    th {
      text-align: ${isRTL ? 'right' : 'left'};
      font-weight: 600; font-size: 8pt;
      letter-spacing: ${isRTL ? '0' : '0.08em'};
      text-transform: ${isRTL ? 'none' : 'uppercase'};
      color: ${c.textMuted};
      padding-block: 0 4pt; padding-inline: 0 6pt;
      border-bottom: 1pt solid ${c.hairline};
    }
    td {
      padding-block: 5pt; padding-inline: 0 6pt;
      border-bottom: 1pt solid ${c.hairline}; vertical-align: top;
    }
    tr { page-break-inside: avoid; break-inside: avoid; }
    td.end, th.end { text-align: ${isRTL ? 'left' : 'right'}; padding-inline-end: 0; }
    tfoot td { font-weight: 700; border-bottom: none; border-top: 1.5pt solid ${c.text}; }

    dl { display: grid; grid-template-columns: auto 1fr; gap: 4pt 14pt; margin: 0; font-size: 9.5pt; }
    dt { color: ${c.textMuted}; }
    dd { margin: 0; }

    .note { padding: 7pt 0; border-bottom: 1pt solid ${c.hairline}; page-break-inside: avoid; }
    .note .head { color: ${c.textMuted}; font-size: 8.5pt; margin-bottom: 2pt; }
    .badge {
      display: inline-block; font-size: 8pt; padding: 1pt 5pt;
      border: 0.75pt solid ${c.stroke}; border-radius: 3pt; color: ${c.textSecondary};
    }
    .badge.overdue { color: ${c.statusOverdue}; border-color: ${c.statusOverdue}; }
    .badge.dueSoon { color: ${c.statusDueSoon}; border-color: ${c.statusDueSoon}; }
    .badge.critical { color: ${c.dangerText}; border-color: ${c.dangerText}; }
    .badge.fixed { color: ${c.successText}; border-color: ${c.successText}; }

    .empty { color: ${c.textMuted}; font-style: italic; padding: 6pt 0; }
    .footnote { color: ${c.textMuted}; font-size: 8.5pt; margin-top: 18pt; }
  `;
}

function table(headers: string[], rows: string[][], endColumns: number[] = [], footer?: string[]): string {
  const isEnd = (i: number) => (endColumns.includes(i) ? ' class="end"' : '');
  return `<table>
    <thead><tr>${headers.map((h, i) => `<th${isEnd(i)}>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows
      .map((r) => `<tr>${r.map((cell, i) => `<td${isEnd(i)}>${cell}</td>`).join('')}</tr>`)
      .join('')}</tbody>
    ${
      footer
        ? `<tfoot><tr>${footer.map((cell, i) => `<td${isEnd(i)}>${cell}</td>`).join('')}</tr></tfoot>`
        : ''
    }
  </table>`;
}

function section(title: string, body: string): string {
  return `<section><h3>${title}</h3>${body}</section>`;
}

function empty(message: string): string {
  return `<p class="empty">${message}</p>`;
}

function carSection(vehicle: Vehicle, data: PdfGarage, loc: PdfLocale): string {
  const { t, f } = loc;
  const services = data.services
    .filter((s) => s.vehicleId === vehicle.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const rules = data.reminders.filter((r) => r.vehicleId === vehicle.id);
  const issues = data.issues
    .filter((i) => i.vehicleId === vehicle.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const notes = data.notes
    .filter((n) => n.vehicleId === vehicle.id)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  const logs = data.mileageLogs
    .filter((m) => m.vehicleId === vehicle.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const title = vehicle.nickname?.trim() || `${vehicle.make} ${vehicle.model}`;
  const sub = [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(' ');

  const details: [string, string][] = [
    [t('pdf.field.year'), `<span class="num">${esc(vehicle.year)}</span>`],
    [t('pdf.field.mileage'), `<span class="num">${esc(f.mileage(vehicle.currentMileage))}</span>`],
    [t('pdf.field.plate'), vehicle.plate ? `<span class="ltr">${esc(vehicle.plate)}</span>` : DASH],
    [t('pdf.field.vin'), vehicle.vin ? `<span class="ltr num">${esc(vehicle.vin)}</span>` : DASH],
    [t('pdf.field.added'), `<span class="num">${esc(f.date(vehicle.createdAt))}</span>`],
  ];
  // Printed only when filled in: a column of empty marks says nothing.
  const measured = (value: number | null, unit: string): string | null =>
    value === null ? null : t('myCar.spec.value', { value: formatDecimal(value, 0), unit });
  const optional: [string, string | null][] = [
    [t('myCar.details.purchased'), vehicle.purchaseDate ? f.date(vehicle.purchaseDate) : null],
    [t('myCar.spec.engine'), vehicle.engine],
    [t('myCar.spec.gearbox'), vehicle.gearbox],
    [t('myCar.spec.displacement'), measured(vehicle.displacementCc, t('myCar.unit.cc'))],
    [t('myCar.spec.power'), measured(vehicle.powerHp, t('myCar.unit.hp'))],
    [t('myCar.spec.torque'), measured(vehicle.torqueNm, t('myCar.unit.nm'))],
  ];
  for (const [label, value] of optional) if (value) details.push([label, esc(value)]);
  if (vehicle.wheelSize) {
    details.push([t('myCar.spec.wheels'), `<span class="ltr">${esc(vehicle.wheelSize)}</span>`]);
  }
  const stamped: [string, string | null][] = [
    [t('myCar.spec.chassisNumber'), vehicle.chassisNumber],
    [t('myCar.spec.engineNumber'), vehicle.engineNumber],
  ];
  for (const [label, value] of stamped) {
    if (value) details.push([label, `<span class="ltr num">${esc(value)}</span>`]);
  }
  if (vehicle.licenseExpiry) {
    details.push([t('myCar.spec.licenseExpiry'), esc(f.date(vehicle.licenseExpiry))]);
  }

  const fluids = sortFluids(data.fluids.filter((l) => l.vehicleId === vehicle.id), FLUID_TYPES);

  // Newest first like every other table, but by odometer: consumption reads down
  // the column in driving order, and two fuel-ups on one day still line up.
  const fuel = data.fuelLogs
    .filter((l) => l.vehicleId === vehicle.id)
    .sort((a, b) => b.mileage - a.mileage);
  const readings = fuelReadings(fuel);
  const consumption = (reading: FuelReading | undefined): string =>
    reading?.kind === 'measured' ? esc(f.per100(reading.litersPer100)) : DASH;

  const spend = costByType(services, t);
  const total = totalSpent(services);

  return `
  <article class="car">
    <header>
      <h2>${esc(title)}</h2>
      <p class="sub">${esc(sub)}</p>
    </header>

    ${section(
      t('pdf.section.details'),
      `<dl>${details.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`
    )}

    ${
      fluids.length === 0
        ? ''
        : section(
            t('pdf.section.fluids'),
            table(
              [
                t('myCar.fluid.type'),
                t('myCar.fluid.brand'),
                t('myCar.fluid.grade'),
                t('myCar.fluid.quantity'),
                t('pdf.col.every'),
                t('pdf.col.notes'),
              ],
              fluids.map((l) => {
                const rule = fluidRule(rules, l);
                return [
                  esc(fluidLabel(t, l)),
                  esc(l.brand) || DASH,
                  l.grade ? `<span class="ltr">${esc(l.grade)}</span>` : DASH,
                  l.liters === null ? DASH : `<span class="num">${esc(quantityLabel(t, l.liters))}</span>`,
                  esc(rule ? ruleLabel(t, f, rule) : null) || DASH,
                  escMultiline(l.notes) || DASH,
                ];
              })
            )
          )
    }

    ${section(
      t('pdf.section.service'),
      services.length === 0
        ? empty(t('pdf.empty.service'))
        : table(
            [
              t('pdf.col.date'),
              t('pdf.col.service'),
              t('pdf.col.mileage'),
              t('pdf.col.shop'),
              t('pdf.col.notes'),
              t('pdf.col.cost'),
            ],
            services.map((s) => [
              `<span class="num">${esc(f.date(s.date))}</span>`,
              esc(serviceLabel(t, s.type, s.customLabel)),
              `<span class="num">${esc(f.mileage(s.mileage))}</span>`,
              esc(s.shop) || DASH,
              escMultiline(s.notes) || DASH,
              s.cost == null ? DASH : `<span class="num">${esc(f.money(s.cost))}</span>`,
            ]),
            [5],
            ['', '', '', '', t('pdf.total'), `<span class="num">${esc(f.money(total))}</span>`]
          )
    )}

    ${
      fuel.length === 0
        ? ''
        : section(
            t('pdf.section.fuel'),
            table(
              [
                t('pdf.col.date'),
                t('pdf.col.mileage'),
                t('pdf.col.fuel'),
                t('pdf.col.price'),
                t('pdf.col.consumption'),
                t('pdf.col.paid'),
              ],
              fuel.map((l) => [
                `<span class="num">${esc(f.date(l.date))}</span>`,
                `<span class="num">${esc(f.mileage(l.mileage))}</span>`,
                `<span class="num">${esc(`${f.liters(litersOf(l))} · ${gradeLabel(t, l.grade)}`)}</span>`,
                `<span class="num">${esc(f.price(l.pricePerLiter))}</span>`,
                `<span class="num">${consumption(readings.get(l.id))}</span>`,
                `<span class="num">${esc(f.money(l.cost))}</span>`,
              ]),
              [5],
              [
                '',
                '',
                '',
                '',
                t('pdf.total'),
                `<span class="num">${esc(f.money(fuel.reduce((sum, l) => sum + l.cost, 0)))}</span>`,
              ]
            )
          )
    }

    ${section(
      t('pdf.section.reminders'),
      rules.length === 0
        ? empty(t('pdf.empty.reminders'))
        : table(
            [t('pdf.col.service'), t('pdf.col.every'), t('pdf.col.lastDone'), t('pdf.col.state')],
            rules.map((rule) => {
              const status = reminderStatus(rule, vehicle, t);
              const every = [
                rule.mileageInterval != null ? f.distance(rule.mileageInterval) : null,
                rule.timeIntervalDays != null ? t('pdf.days', { count: rule.timeIntervalDays }) : null,
              ]
                .filter(Boolean)
                .join(' · ');
              const last = [
                rule.lastDoneDate ? f.date(rule.lastDoneDate) : null,
                rule.lastDoneMileage != null ? f.mileage(rule.lastDoneMileage) : null,
              ]
                .filter(Boolean)
                .join(' · ');
              return [
                esc(serviceLabel(t, rule.serviceType, rule.customLabel)),
                `<span class="num">${esc(every) || DASH}</span>`,
                `<span class="num">${esc(last) || DASH}</span>`,
                `<span class="badge ${status.state}">${esc(reminderStateLabel(t, status.state))}</span>`,
              ];
            })
          )
    )}

    ${section(
      t('pdf.section.issues'),
      issues.length === 0
        ? empty(t('pdf.empty.issues'))
        : table(
            [
              t('pdf.col.reported'),
              t('pdf.col.issue'),
              t('pdf.col.severity'),
              t('pdf.col.status'),
            ],
            issues.map((issue) => [
              `<span class="num">${esc(f.date(issue.createdAt))}</span>`,
              `<strong>${esc(issue.title)}</strong>${
                issue.description ? `<br>${escMultiline(issue.description)}` : ''
              }`,
              `<span class="badge ${issue.severity}">${esc(severityLabel(t, issue.severity))}</span>`,
              `<span class="badge ${issue.status}">${esc(statusLabel(t, issue.status))}</span>`,
            ])
          )
    )}

    ${section(
      t('pdf.section.notes'),
      notes.length === 0
        ? empty(t('pdf.empty.notes'))
        : notes
            .map(
              (n) => `<div class="note">
                <div class="head"><span class="num">${esc(f.date(n.updatedAt))}</span>${
                  n.pinned ? ` · ${esc(t('pdf.pinned'))}` : ''
                }</div>
                <div>${escMultiline(n.body)}</div>
              </div>`
            )
            .join('')
    )}

    ${section(
      t('pdf.section.mileage'),
      logs.length === 0
        ? empty(t('pdf.empty.mileage'))
        : table(
            [t('pdf.col.date'), t('pdf.col.reading')],
            logs.map((m) => [
              `<span class="num">${esc(f.date(m.date))}</span>`,
              `<span class="num">${esc(f.mileage(m.mileage))}</span>`,
            ]),
            [1]
          )
    )}

    ${
      spend.length === 0
        ? ''
        : section(
            t('pdf.section.spend'),
            table(
              [t('pdf.col.service'), t('pdf.col.count'), t('pdf.col.total')],
              spend.map((s) => [
                esc(s.label),
                `<span class="num">${esc(s.count)}</span>`,
                `<span class="num">${esc(f.money(s.total))}</span>`,
              ]),
              [1, 2]
            )
          )
    }
  </article>`;
}

export function buildGarageHtml(data: PdfGarage, loc: PdfLocale): string {
  const { t, f, language } = loc;
  const isRTL = language === 'ar';
  const totalSpend = totalSpent(data.services);
  const fuelSpend = data.fuelLogs.reduce((sum, l) => sum + l.cost, 0);

  const body =
    data.vehicles.length === 0
      ? empty(t('pdf.noCars'))
      : data.vehicles.map((v) => carSection(v, data, loc)).join('');

  return `<!DOCTYPE html>
<html lang="${language}" dir="${isRTL ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t('pdf.title'))}</title>
<style>${styles(isRTL)}</style>
</head>
<body>
  <div class="cover">
    <p class="wordmark">Garage</p>
    <h1>${esc(t('pdf.title'))}</h1>
    <p class="meta num">${esc(t('pdf.exportedOn', { date: f.date(new Date()) }))}</p>
    <p class="counts">${esc(
      [
        t('pdf.summary.cars', { count: data.vehicles.length }),
        t('pdf.summary.services', { count: data.services.length }),
        t('pdf.summary.spend', { amount: f.money(totalSpend) }),
        ...(fuelSpend > 0 ? [t('pdf.summary.fuel', { amount: f.money(fuelSpend) })] : []),
      ].join(' · ')
    )}</p>
  </div>
  ${body}
  <p class="footnote">${esc(t('pdf.photosOmitted'))}</p>
</body>
</html>`;
}

/**
 * Renders the whole garage as a PDF and opens the share sheet.
 *
 * Photos are deliberately absent. They are local file paths, and iOS renders
 * print HTML in a WKWebView that will not load a local asset URL, so the only
 * way to include them would be to inline every receipt as base64. That turns a
 * filing document into a tens-of-megabytes attachment for something the JSON
 * export does not carry either. The footnote says so on the page rather than
 * leaving somebody to wonder.
 */
export async function exportGaragePdf(data: PdfGarage, loc: PdfLocale): Promise<void> {
  const html = buildGarageHtml(data, loc);
  const { uri } = await Print.printToFileAsync({ html, width: PAGE.width, height: PAGE.height });

  // printToFileAsync names the file with a random id. The share sheet shows the
  // file name, so it is worth one move to make the thing that lands in somebody's
  // downloads folder say what it is.
  const stamp = new Date().toISOString().slice(0, 10);
  const named = new File(Paths.cache, `${loc.t('pdf.fileName')}-${stamp}.pdf`);
  let target = uri;
  try {
    if (named.exists) named.delete();
    const printed = new File(uri);
    printed.moveSync(named);
    target = named.uri;
  } catch {
    // A rename is a nicety. If it fails, share the file we actually have.
  }

  await Sharing.shareAsync(target, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: loc.t('pdf.shareTitle'),
  });
}
