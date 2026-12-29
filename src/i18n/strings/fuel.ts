import { defineStrings } from '../define';

/**
 * The Fuel section: the consumption dial, the month, the log, and the sheet
 * that adds to it.
 *
 * One entry is a "fuel-up", never a "fill-up": the sheet asks whether the tank
 * was filled to the top, and a fill-up that did not fill it is a sentence that
 * argues with itself. Arabic has the same split in تعبئة (the visit) against
 * خزان ممتلئ (the full tank), so those two are never swapped either.
 *
 * Units are templates rather than suffixes glued on at the call site, because
 * the slash and the hundred sit in a different place in each language.
 */
export const fuel = defineStrings({
  en: {
    'fuel.unit.liters': '{value} L',
    'fuel.unit.economy': '{value} {unit}/L',
    'fuel.unit.per100': '{value} L/100 {unit}',

    'fuel.overline': 'All time',
    'fuel.title': 'Consumption',
    'fuel.gauge.perLiter': '{unit} per liter',
    'fuel.gauge.a11y': 'Average consumption {economy}, or {per100}',
    'fuel.stat.per100': 'L/100 {unit}',
    'fuel.stat.costPer': 'Cost per {unit}',
    'fuel.stat.count': { one: 'Fuel-up', other: 'Fuel-ups' },
    'fuel.waiting.title': 'One more full tank to go',
    'fuel.waiting.body':
      'Consumption is measured between two full tanks. Fill to the top next time and Garage works it out.',

    'fuel.month.title': 'This month',
    'fuel.month.spent': 'Spent on fuel',
    'fuel.month.driven': 'Driven',
    'fuel.month.consumption': 'Consumption',
    'fuel.month.empty': 'No fuel-ups this month yet.',

    'fuel.chart.title': 'L/100 {unit} by month',
    'fuel.chart.caption': 'Lower is better.',
    'fuel.chart.a11y': '{month}, {value}',

    'fuel.log.overline': 'History',
    'fuel.log.title': 'Fuel-ups',
    'fuel.log.action': 'Log fuel-up',
    'fuel.log.emptyTitle': 'No fuel logged yet',
    'fuel.log.emptyBody':
      'Log each fuel-up and Garage works out your real consumption and what the driving costs.',

    'fuel.row.title': '{liters} · {grade}',
    'fuel.row.caption': '{date} · {mileage}',
    'fuel.row.measured': '{economy} · {per100}',
    'fuel.row.baseline': 'Counting starts here',
    'fuel.row.partial': 'Not a full tank, counted with the next one',
    'fuel.row.a11y': '{title}, {date}, {mileage}, {cost}. {reading}. Edit fuel-up',

    'fuel.sheet.edit': 'Edit fuel-up',
    'fuel.sheet.grade': 'Fuel type',
    'fuel.sheet.paid': 'Amount paid',
    'fuel.sheet.price': 'Price per liter',
    'fuel.sheet.full': 'I filled the tank to the top',
    'fuel.sheet.fullHint':
      'Consumption is measured between full tanks. Leave this off and the fuel counts with the next one.',
    'fuel.sheet.result': 'This fuel-up',
    'fuel.sheet.resultOver': '{reading} over {distance}',
    'fuel.sheet.mileageError': 'Enter the odometer reading at the pump.',
    'fuel.sheet.mileageLow': 'Has to be above {value}, logged on {date}.',
    'fuel.sheet.mileageHigh': 'Has to be below {value}, logged on {date}.',
    'fuel.sheet.mileageSame': 'There is already a fuel-up at {value}.',
    'fuel.sheet.paidError': 'Enter what you paid, like 1100.',
    'fuel.sheet.priceError': 'Enter a price like 24.50.',
    'fuel.sheet.saveError': "Couldn't save. Try again.",
    'fuel.sheet.delete': 'Delete fuel-up',
    'fuel.sheet.deleteBody':
      "Removes it and works out consumption again without it. This can't be undone.",
    'fuel.sheet.deleteA11y': 'Delete this fuel-up from {date}',
  },
  ar: {
    'fuel.unit.liters': '{value} لتر',
    'fuel.unit.economy': '{value} {unit}/لتر',
    'fuel.unit.per100': '{value} لتر/100 {unit}',

    'fuel.overline': 'منذ البداية',
    'fuel.title': 'الاستهلاك',
    'fuel.gauge.perLiter': '{unit} لكل لتر',
    'fuel.gauge.a11y': 'متوسط الاستهلاك {economy}، أو {per100}',
    'fuel.stat.per100': 'لتر/100 {unit}',
    'fuel.stat.costPer': 'التكلفة لكل {unit}',
    // Set under the numeral, so the dual and the 3 to 10 ending still show even
    // though the count itself is drawn separately.
    'fuel.stat.count': {
      zero: 'تعبئات',
      one: 'تعبئة',
      two: 'تعبئتان',
      few: 'تعبئات',
      many: 'تعبئة',
      other: 'تعبئة',
    },
    'fuel.waiting.title': 'باقي خزان ممتلئ واحد',
    'fuel.waiting.body':
      'يُقاس الاستهلاك بين خزانين ممتلئين. املأ الخزان لآخره في المرة القادمة وسيحسبه Garage.',

    'fuel.month.title': 'هذا الشهر',
    'fuel.month.spent': 'المدفوع للوقود',
    'fuel.month.driven': 'المسافة المقطوعة',
    'fuel.month.consumption': 'الاستهلاك',
    'fuel.month.empty': 'لا تعبئات هذا الشهر بعد.',

    'fuel.chart.title': 'لتر/100 {unit} حسب الشهر',
    'fuel.chart.caption': 'الأقل أفضل.',
    'fuel.chart.a11y': '{month}، {value}',

    'fuel.log.overline': 'السجل',
    'fuel.log.title': 'تعبئات الوقود',
    'fuel.log.action': 'تسجيل تعبئة',
    'fuel.log.emptyTitle': 'لا وقود مسجل بعد',
    'fuel.log.emptyBody': 'سجّل كل تعبئة وسيحسب Garage استهلاكك الحقيقي وتكلفة القيادة.',

    'fuel.row.title': '{liters} · {grade}',
    'fuel.row.caption': '{date} · {mileage}',
    'fuel.row.measured': '{economy} · {per100}',
    'fuel.row.baseline': 'يبدأ الحساب من هنا',
    'fuel.row.partial': 'الخزان غير ممتلئ، تُحسب مع التعبئة التالية',
    'fuel.row.a11y': '{title}، {date}، {mileage}، {cost}. {reading}. تعديل التعبئة',

    'fuel.sheet.edit': 'تعديل التعبئة',
    'fuel.sheet.grade': 'نوع الوقود',
    'fuel.sheet.paid': 'المبلغ المدفوع',
    'fuel.sheet.price': 'سعر اللتر',
    'fuel.sheet.full': 'ملأت الخزان لآخره',
    'fuel.sheet.fullHint':
      'يُقاس الاستهلاك بين خزانين ممتلئين. اتركها بلا علامة ويُحسب هذا الوقود مع التعبئة التالية.',
    'fuel.sheet.result': 'هذه التعبئة',
    'fuel.sheet.resultOver': '{reading} خلال {distance}',
    'fuel.sheet.mileageError': 'أدخل قراءة العداد عند المحطة.',
    'fuel.sheet.mileageLow': 'يجب أن تزيد على {value}، المسجلة في {date}.',
    'fuel.sheet.mileageHigh': 'يجب أن تقل عن {value}، المسجلة في {date}.',
    'fuel.sheet.mileageSame': 'توجد تعبئة مسجلة بالفعل عند {value}.',
    'fuel.sheet.paidError': 'أدخل المبلغ المدفوع مثل 1100.',
    'fuel.sheet.priceError': 'أدخل سعرًا مثل 24.50.',
    'fuel.sheet.saveError': 'تعذّر الحفظ. حاول مرة أخرى.',
    'fuel.sheet.delete': 'حذف التعبئة',
    'fuel.sheet.deleteBody': 'تُحذف التعبئة ويُحسب الاستهلاك من جديد بدونها. لا يمكن التراجع عن ذلك.',
    'fuel.sheet.deleteA11y': 'حذف تعبئة {date}',
  },
});
