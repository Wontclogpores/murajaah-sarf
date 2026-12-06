// مراجعة الصعب: تجميع كل الأقسام والبطاقات والأسئلة المقالات المُعلَّمة بصعوبتها
import { fetchAllMaterials } from '../data.js';
import { el, renderInline } from '../render-blocks.js';
import { store, toArNum } from '../store.js';

const TYPE_LABELS = {
  section: 'قسم من مذكرة',
  card: 'بطاقة حفظ',
  essay: 'سؤال مقالي',
};

export async function renderReview(container, navigate) {
  const materials = await fetchAllMaterials();
  const matMap = new Map(materials.map((m) => [m.id, m]));
  const hardMap = store.getHardMap();
  const items = Object.entries(hardMap);

  container.appendChild(
    el('div', { className: 'section-head' }, [
      el('h1', { className: 'section-title', id: 'view-heading', tabindex: '-1', text: 'مراجعة الصعب' }),
      el('span', { className: 'section-hint', text: `${toArNum(items.length)} عنصرًا محفوظًا للمراجعة المركزة` }),
    ])
  );

  if (!items.length) {
    container.appendChild(
      el('div', { className: 'empty-box' }, [
        el('img', {
          className: 'empty-img',
          src: './assets/img/review-empty.webp',
          alt: 'رسم توضيحي لدفتر مراجعة منظَّم وخالٍ من الصعوبات',
          width: 210,
          height: 160,
          onerror: (e) => { e.currentTarget.style.display = 'none'; },
        }),
        el('h2', { className: 'block-title', style: 'margin-bottom:8px;', text: 'قائمة الصعب فارغة حاليًّا' }),
        el('p', {
          className: 'section-hint',
          style: 'max-width:48ch;margin:0 auto 16px;',
          text: 'أثناء قراءة المذكرات أو مراجعة البطاقات ومحاكاة الامتحان، اضغط «تحديد كصعب» أو «لم أتقن» ليُجمع كل ما يحتاج تركيزًا هنا.',
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'الانتقال إلى المذكرات',
          onClick: () => navigate('/'),
        }),
      ])
    );
    return;
  }

  for (const [id, meta] of items) {
    const mat = matMap.get(meta.materialId);
    const essayObj = meta.type === 'essay' ? mat?.essays?.find((e) => e.id === id) : null;
    const cardObj = meta.type === 'card' ? mat?.flashcards?.find((c) => c.id === id) : null;

    const card = el('article', { className: 'panel-card' }, [
      el('div', { className: 'block-head' }, [
        el('div', { className: 'block-title-wrap' }, [
          el('span', { className: 'mini-tag is-hard', text: TYPE_LABELS[meta.type] || 'صعب' }),
          el('span', { className: 'notebook-num', text: meta.materialTitle || mat?.title || '' }),
        ]),
        el('div', { className: 'block-controls' }, [
          el('a', {
            href: `#/m/${meta.materialId}/${meta.refId || ''}`,
            className: 'btn',
            text: 'فتح في المذكرة ↗',
            onClick: (e) => {
              e.preventDefault();
              navigate(`/m/${meta.materialId}/${meta.refId || ''}`);
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            text: 'أزِل من الصعب (أتقنتُه)',
            onClick: () => {
              store.setHard(id, null, false);
              container.innerHTML = '';
              renderReview(container, navigate);
            },
          }),
        ]),
      ]),
      el('h3', { className: 'block-title' }, renderInline(meta.title)),
      cardObj
        ? el('div', { className: 'blk-callout', style: 'margin-top:12px;' }, [
            el('div', { className: 'blk-callout-title', text: 'الجواب:' }),
            el('div', {}, renderInline(cardObj.back)),
          ])
        : null,
      essayObj
        ? el('div', { className: 'blk-callout', style: 'margin-top:12px;' }, [
            el('div', { className: 'blk-callout-title', text: 'الإجابة النموذجية:' }),
            el('div', {}, renderInline(essayObj.modelAnswer)),
          ])
        : null,
    ]);
    container.appendChild(card);
  }
}
