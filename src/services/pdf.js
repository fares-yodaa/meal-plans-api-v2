const PDFDocument = require('pdfkit');

const MARGIN = 48;
const HEADING_HEIGHT = 18;
const ROW_HEIGHT = 16;
const TEXT = '#161616';
const MUTED = '#5c5c5c';

const money = (value) => Number(value).toFixed(2) + ' JOD';

function ensureSpace(doc, height) {
  if (doc.y + height > doc.page.height - MARGIN) {
    doc.addPage();
  }
}

function heading(doc, text) {
  doc.moveDown(1);
  ensureSpace(doc, HEADING_HEIGHT + ROW_HEIGHT);
  doc.font('Helvetica-Bold').fontSize(14).fillColor(TEXT).text(text, MARGIN);
  doc.moveDown(0.3);
}

function shoppingRow(doc, item, showStore) {
  ensureSpace(doc, ROW_HEIGHT);
  const y = doc.y;
  doc.rect(MARGIN, y + 1, 9, 9).strokeColor(MUTED).stroke();
  doc.font('Helvetica').fontSize(11).fillColor(TEXT);
  const store = showStore && item.supermarket_name ? ` (${item.supermarket_name})` : '';
  doc.text(`${item.packs} x ${item.product_name}${store}`, MARGIN + 18, y, { width: 360, height: ROW_HEIGHT, ellipsis: true });
  doc.text(money(item.line_cost), 440, y, { width: 107, align: 'right' });
  doc.y = y + ROW_HEIGHT;
}

function streamPlanPdf({ plan, supermarket, meals, shopping_items: items, total_cost: total }, days, res) {
  const doc = new PDFDocument({ size: 'A4', margin: MARGIN });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="eatease-plan-${plan.id}.pdf"`);
  doc.pipe(res);

  const store = plan.several_supermarkets ? 'Several supermarkets' : supermarket ? `${supermarket.name}, ${supermarket.branch}` : 'Supermarket removed';
  doc.font('Helvetica-Bold').fontSize(22).fillColor(TEXT).text('EatEase');
  doc.font('Helvetica-Bold').fontSize(16).fillColor(TEXT).text(plan.name);
  doc.font('Helvetica').fontSize(11).fillColor(MUTED).text(`${store}  |  ${plan.people} ${plan.people === 1 ? 'person' : 'people'}  |  ${money(total)} of ${money(plan.budget)}`);

  heading(doc, 'Shopping list');
  for (const category of new Set(items.map((item) => item.category))) {
    ensureSpace(doc, HEADING_HEIGHT + ROW_HEIGHT);
    doc.moveDown(0.3).font('Helvetica-Bold').fontSize(10).fillColor(TEXT).text(category, MARGIN);
    items.filter((item) => item.category === category).forEach((item) => shoppingRow(doc, item, plan.several_supermarkets));
  }

  if (plan.kitchen_used.length > 0) {
    heading(doc, 'Already in your kitchen');
    doc.font('Helvetica').fontSize(11).text(plan.kitchen_used.map((item) => `${item.name} ${item.quantity} ${item.unit}`).join(', '), MARGIN);
  }

  heading(doc, 'Meals');
  const weeks = [...new Set(meals.map((meal) => meal.week))];
  for (const week of weeks) {
    for (const day of days) {
      const dayMeals = meals.filter((meal) => meal.week === week && meal.day_of_week === day);
      if (dayMeals.length > 0) {
        ensureSpace(doc, HEADING_HEIGHT + dayMeals.length * ROW_HEIGHT);
        doc.moveDown(0.3).font('Helvetica-Bold').fontSize(11).fillColor(TEXT).text(weeks.length > 1 ? `Week ${week}, ${day}` : day, MARGIN);
        for (const meal of dayMeals) {
          doc.font('Helvetica').fontSize(11).fillColor(TEXT).text(`${meal.slot[0].toUpperCase() + meal.slot.slice(1)}: ${meal.title}${meal.is_leftover ? ' (leftovers)' : ''}`, MARGIN + 18);
        }
      }
    }
  }
  doc.end();
}

module.exports = { streamPlanPdf };
