/* Страница кредитов: читает content/photo-credits.json и показывает
   авторов/лицензии. Ничего не отправляет и не зависит от CMS. */

(function () {
  'use strict';

  const list = document.getElementById('creditsList');
  if (!list) return;

  const esc = (value) =>
    String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  fetch('content/photo-credits.json', { cache: 'no-store' })
    .then((response) => {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    })
    .then((items) => {
      list.innerHTML = items
        .map(
          (item) =>
            '<li class="credit">' +
            '<a href="' + esc(item.source) + '" target="_blank" rel="noopener noreferrer">' + esc(item.title) + '</a>' +
            '<span>' + esc(item.author) + ' · ' + esc(item.license) + '</span>' +
            '</li>',
        )
        .join('');
    })
    .catch(() => {
      list.innerHTML = '<li>Не удалось загрузить список. Проверьте, что сервер запущен: npm start.</li>';
    });
})();
