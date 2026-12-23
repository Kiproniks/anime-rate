const grid = document.querySelector('#grid');
const template = document.querySelector('template');
const message = document.querySelector('#message');
const catalog = document.querySelector('#catalog');
const mine = document.querySelector('#mine');
const filter = document.querySelector('#filter');
const tabs = filter.querySelectorAll('button');
let currentStatus = 'Хочу посмотреть';
const random = document.querySelector('#random');
const input = document.querySelector('form input');
const picks = document.querySelector('#picks');
const genre = document.querySelector('#genre');
const selectedGenres = document.querySelector('#selectedGenres');
const year = document.querySelector('#year');
const releaseStatus = document.querySelector('#release');
const calendar = document.querySelector('#calendar');
let fromYear = 0;
let toYear = 0;
const episodes = document.querySelector('#episodes');
const dialog = document.querySelector('dialog');

function setYears(first, last) {
  fromYear = first;
  toYear = last;
  let title = first || 'Любой год';
  if (last && last !== first) title = first + '–' + last;
  year.querySelector('summary').textContent = title;
  calendar.querySelectorAll('button').forEach(button => {
    const y = Number(button.textContent);
    button.setAttribute('aria-pressed', y >= first && y <= (last || first));
  });
}

for (let y = new Date().getFullYear(); y >= 1995; y--) {
  const button = document.createElement('button');
  button.textContent = y;
  button.onclick = () => {
    if (!fromYear || toYear) setYears(y, 0);
    else setYears(Math.min(fromYear, y), Math.max(fromYear, y));
  };
  calendar.append(button);
}
document.querySelector('#allYears').onclick = () => setYears(0, 0);
document.querySelector('#applyYears').onclick = () => { year.open = false; };

const site = 'https://anilibria.top';
const start = 'anime/releases/list?ids=1210,1337,5620,6826,8443,8789,9161,9528,9542,9621';
let saved = [];
try {
  saved = JSON.parse(localStorage.getItem('animeRate') || '[]');
} catch (error) {
  console.warn('Не удалось прочитать список');
}
let request = 0;

function draw(items) {
  grid.textContent = '';
  message.textContent = items.length ? '' : 'Ничего не найдено';
  document.querySelector('#mine small').textContent = saved.length;

  items.forEach(anime => {
    const card = template.content.cloneNode(true);
    const status = card.querySelector('.status');
    const score = card.querySelector('.score');
    const remove = card.querySelector('.remove');
    const img = card.querySelector('img');
    img.src = site + anime.poster;
    card.querySelector('.title').textContent = anime.title;
    card.querySelector('.details').onclick = () => showDetails(anime);
    card.querySelector('.info').textContent = animeInfo(anime);
    status.setAttribute('aria-label', 'Статус — ' + anime.title);
    score.setAttribute('aria-label', 'Оценка — ' + anime.title);

    const entry = saved.find(item => item.id === anime.id);
    if (entry) {
      status.value = entry.status;
      score.value = entry.score;
      remove.hidden = false;
      remove.setAttribute('aria-label', 'Удалить из списка — ' + anime.title);
      status.classList.add('saved');
    }

    function update() {
      saved = saved.filter(item => item.id !== anime.id);
      if (status.value) {
        anime.status = status.value;
        anime.score = Number(score.value);
        saved.push(anime);
      }
      if (filter.hidden) draw(items);
      else showList();
      try {
        localStorage.setItem('animeRate', JSON.stringify(saved));
      } catch (error) {
        message.textContent = 'Браузер запретил сохранение. Изменения останутся до перезагрузки.';
      }
    }

    remove.onclick = () => {
      status.value = '';
      update();
    };
    status.onchange = () => {
      currentStatus = status.value;
      update();
    };
    score.onchange = () => {
      if (!status.value) status.value = 'Посмотрел';
      update();
    };
    grid.append(card);
  });
}

function page(title, personal) {
  document.querySelector('h1').textContent = title;
  catalog.classList.toggle('active', !personal);
  mine.classList.toggle('active', personal);
  filter.hidden = !personal;
  picks.hidden = personal;
  selectedGenres.hidden = personal || !genre.querySelector(':checked');
  request++;
}

function showList() {
  page('Мой список', true);
  tabs.forEach(tab => {
    tab.setAttribute('aria-pressed', tab.value === currentStatus);
    tab.querySelector('small').textContent = saved.filter(item => item.status === tab.value).length;
  });
  const items = saved.filter(item => item.status === currentStatus);
  items.sort((a, b) => b.score - a.score);
  draw(items);
  if (!items.length) message.textContent = 'В этой вкладке пока нет аниме.';
  if (!saved.length) message.textContent = 'Выбери статус или поставь оценку в каталоге.';
}

async function getData(path) {
  const response = await fetch(site + '/api/v1/' + path, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Ошибка ' + response.status);
  return response.json();
}

function animeInfo(anime) {
  let info = anime.year + ' · ' + anime.type;
  if (anime.episodes) info += ' · ' + anime.episodes + ' сер.';
  return info;
}

async function showDetails(anime) {
  dialog.anime = anime;
  const text = document.querySelector('#description');
  document.querySelector('#name').textContent = anime.title;
  dialog.querySelector('.info').textContent = animeInfo(anime);
  if (anime.genres) dialog.querySelector('.info').textContent += ' · ' + anime.genres;
  text.textContent = 'Загрузка…';
  dialog.showModal();
  if (anime.description === undefined) {
    try {
      const release = await getData('anime/releases/' + anime.id);
      anime.description = release.description;
    } catch (error) {
      if (dialog.open && dialog.anime === anime) text.textContent = 'Не удалось загрузить описание.';
      return;
    }
  }
  if (dialog.anime !== anime) return;
  const description = anime.description || 'У этого аниме пока нет описания.';
  if (description.length <= 500) {
    text.textContent = description;
  } else {
    const end = description.lastIndexOf('.', 499);
    text.textContent = end > 200 ? description.slice(0, end + 1) : description.slice(0, 500).trim() + '…';
  }
}

document.querySelector('#close').onclick = () => dialog.close();

function matchesLength(count, range) {
  if (!range) return true;
  if (!count) return false;
  if (range === '12') return count <= 12;
  if (range === '24') return count >= 13 && count <= 24;
  if (range === '50') return count >= 25 && count <= 50;
  return count > 50;
}

async function load(path, title, shuffle = false, range = '') {
  page(title, false);
  const current = request;
  grid.textContent = '';
  message.textContent = 'Загрузка…';
  try {
    let releases = [];
    for (let pageNumber = 1; pageNumber <= 5; pageNumber++) {
      const url = pageNumber === 1 ? path : path + '&page=' + pageNumber;
      const result = await getData(url);
      if (current !== request) return;
      const items = result.data || result;
      for (const item of items) {
        if (!matchesLength(item.episodes_total, range)) continue;
        if (!releases.some(x => x.id === item.id)) releases.push(item);
      }
      if (!range || releases.length >= 10 || pageNumber >= result.meta.pagination.total_pages) break;
    }
    if (shuffle) {
      const chosen = [];
      while (chosen.length < 10 && releases.length) {
        const index = Math.floor(Math.random() * releases.length);
        chosen.push(releases.splice(index, 1)[0]);
      }
      releases = chosen;
    }
    const items = releases.map(x => ({
      id: x.id,
      title: x.name.main,
      poster: x.poster.preview,
      year: x.year,
      episodes: x.episodes_total,
      genres: (x.genres || []).map(g => g.name).join(', '),
      description: x.description,
      type: x.type.description
    }));
    draw(items);
  } catch (error) {
    if (current === request) message.textContent = 'Не удалось загрузить аниме. Попробуй ещё раз или открой свой список.';
  }
}

function updateGenres() {
  const checked = genre.querySelectorAll(':checked');
  const names = Array.from(checked).map(box => box.parentElement.textContent);
  genre.querySelector('summary').textContent = checked.length ? 'Жанры · ' + checked.length : 'Все жанры';
  selectedGenres.hidden = !checked.length;
  selectedGenres.textContent = names.join(' + ');
}

genre.onchange = updateGenres;
document.querySelector('#done').onclick = () => { genre.open = false; };
document.addEventListener('click', event => {
  if (!genre.contains(event.target)) genre.open = false;
  if (!year.contains(event.target)) year.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    genre.open = false;
    year.open = false;
  }
});

function clearFilters() {
  genre.querySelectorAll(':checked').forEach(box => { box.checked = false; });
  updateGenres();
  setYears(0, 0);
  releaseStatus.value = '';
  episodes.value = '';
}

catalog.onclick = () => {
  input.value = '';
  clearFilters();
  load(start, 'Подборка аниме');
};
document.querySelector('#reset').onclick = () => catalog.click();
random.onclick = () => {
  input.value = '';
  const checked = genre.querySelectorAll(':checked');
  if (!checked.length && !fromYear && !episodes.value && !releaseStatus.value) {
    load('anime/releases/random?limit=10', 'Случайные аниме');
    return;
  }
  let path = 'anime/catalog/releases?limit=50&include=id,name,genres,poster,year,type,description,episodes_total';
  if (episodes.value === '50' || episodes.value === 'more') path += '&f[sorting]=YEAR_ASC';
  checked.forEach(box => { path += '&f[genres][]=' + box.value; });
  if (fromYear) path += '&f[years][from_year]=' + fromYear + '&f[years][to_year]=' + (toYear || fromYear);
  if (releaseStatus.value) path += '&f[publish_statuses][]=' + releaseStatus.value;
  load(path, 'Подборка аниме', true, episodes.value);
};
mine.onclick = () => {
  input.value = '';
  if (saved.length && !saved.some(item => item.status === currentStatus)) {
    currentStatus = saved[0].status;
  }
  showList();
};
tabs.forEach(tab => {
  tab.onclick = () => {
    currentStatus = tab.value;
    showList();
  };
});
document.querySelector('form').onsubmit = event => {
  event.preventDefault();
  clearFilters();
  const query = input.value.trim();
  if (query) load('app/search/releases?query=' + encodeURIComponent(query), 'Результаты поиска');
  else catalog.click();
};

catalog.click();
