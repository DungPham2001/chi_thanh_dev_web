const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const random = (min, max) => Math.random() * (max - min) + min;

/* ---------- Hiệu ứng gõ chữ ---------- */
const typed = $('.typed');
if (typed && !reduceMotion) {
  const words = typed.dataset.words.split('|');
  let word = 0;
  let length = words[0].length;
  let deleting = true;

  const type = () => {
    length += deleting ? -1 : 1;
    typed.textContent = words[word].slice(0, length);
    let delay = deleting ? 45 : 90;

    if (!deleting && length === words[word].length) {
      deleting = true;
      delay = 1600;
    } else if (deleting && length === 0) {
      deleting = false;
      word = (word + 1) % words.length;
      delay = 300;
    }
    setTimeout(type, delay);
  };
  setTimeout(type, 2200);
}

/* ---------- Nền hạt trong hero ---------- */
const canvas = $('#particles');
if (canvas) {
  const ctx = canvas.getContext('2d');
  let particles = [];
  let width = 0;
  let height = 0;

  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    particles = Array.from({ length: Math.min(70, Math.floor(width / 20)) }, () => ({
      x: random(0, width), y: random(0, height),
      vx: random(-0.3, 0.3), vy: random(-0.3, 0.3), r: random(0.8, 2),
    }));
  };

  const draw = () => {
    ctx.clearRect(0, 0, width, height);
    particles.forEach((p, i) => {
      p.x = (p.x + p.vx + width) % width;
      p.y = (p.y + p.vy + height) % height;
      ctx.fillStyle = 'rgba(200, 190, 255, .6)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const distance = Math.hypot(p.x - q.x, p.y - q.y);
        if (distance < 110) {
          ctx.strokeStyle = `rgba(167, 139, 250, ${0.3 * (1 - distance / 110)})`;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
      }
    });
    if (!reduceMotion) requestAnimationFrame(draw);
  };

  resize();
  draw();
  addEventListener('resize', () => {
    resize();
    if (reduceMotion) draw();
  });
}

/* ---------- Header, thanh tiến trình, nút lên đầu trang ---------- */
const header = $('.header');
const progress = $('.progress');
const toTop = $('.to-top');

function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  header.classList.toggle('is-scrolled', scrollY > 30);
  toTop.classList.toggle('is-visible', scrollY > innerHeight * 0.8);
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();
toTop.addEventListener('click', () => scrollTo({ top: 0 }));

/* ---------- Menu mobile ---------- */
const menuButton = $('.menu-btn');
const nav = $('.nav');

function setMenu(open) {
  nav.classList.toggle('is-open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Đóng menu' : 'Mở menu');
}
menuButton.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
nav.addEventListener('click', (e) => e.target.closest('a') && setMenu(false));
addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));

/* ---------- Hiện dần khi cuộn + đánh dấu menu ---------- */
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-visible');
    revealObserver.unobserve(entry.target);
  });
}, { threshold: 0.12 });
$$('.reveal').forEach((el) => revealObserver.observe(el));

const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    $$('.nav a').forEach((a) =>
      a.classList.toggle('is-active', a.hash === `#${entry.target.id}`));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
$$('main section[id]').forEach((section) => sectionObserver.observe(section));

/* ---------- Hiệu ứng theo chuột ---------- */
if (finePointer && !reduceMotion) {
  $$('.card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty('--x', `${x}px`);
      card.style.setProperty('--y', `${y}px`);
      card.style.transform = `perspective(700px) rotateX(${(0.5 - y / rect.height) * 12}deg) rotateY(${(x / rect.width - 0.5) * 12}deg)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });

  $$('.magnetic').forEach((button) => {
    button.addEventListener('pointermove', (e) => {
      const rect = button.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;
      button.style.transform = `translate(${x * 0.2}px, ${y * 0.3}px)`;
    });
    button.addEventListener('pointerleave', () => { button.style.transform = ''; });
  });
}

/* ---------- Mini game: Bắt sao ---------- */
if ($('#arena')) {
  const arena = $('#arena');
  const star = $('#star');
  const overlay = $('#overlay');
  const startButton = $('#start');
  const GAME_SECONDS = 20;
  let score = 0;
  let timer;

  // localStorage có thể bị chặn (chế độ riêng tư) nên bọc try/catch
  const storage = {
    get() { try { return Number(localStorage.getItem('ctd-best')) || 0; } catch { return 0; } },
    set(value) { try { localStorage.setItem('ctd-best', value); } catch { /* bỏ qua */ } },
  };
  let best = storage.get();
  $('#best').textContent = best;

  function moveStar() {
    star.style.left = `${random(0, arena.clientWidth - 60)}px`;
    star.style.top = `${random(0, arena.clientHeight - 60)}px`;
    star.style.animation = 'none';
    void star.offsetWidth; // chạy lại animation
    star.style.animation = '';
  }

  function burst(x, y) {
    const colors = ['#ff4d9d', '#8b5cf6', '#22d3ee', '#facc15'];
    for (let i = 0; i < 12; i++) {
      const spark = document.createElement('i');
      const angle = (i / 12) * Math.PI * 2;
      spark.className = 'spark';
      spark.style.cssText = `left:${x}px; top:${y}px; background:${colors[i % 4]};
        --dx:${Math.cos(angle) * 60}px; --dy:${Math.sin(angle) * 60}px`;
      spark.addEventListener('animationend', () => spark.remove());
      arena.append(spark);
    }
  }

  function endGame() {
    clearInterval(timer);
    star.hidden = true;
    overlay.hidden = false;
    const isRecord = score > best;
    if (isRecord) {
      best = score;
      storage.set(best);
      $('#best').textContent = best;
    }
    $('#message').textContent = isRecord
      ? `🏆 Kỷ lục mới: ${score} điểm!`
      : `Hết giờ! Bạn được ${score} điểm.`;
    startButton.textContent = 'Chơi lại';
  }

  startButton.addEventListener('click', () => {
    clearInterval(timer);
    score = 0;
    $('#score').textContent = score;
    $('#time').textContent = GAME_SECONDS;
    overlay.hidden = true;
    star.hidden = false;
    moveStar();
    star.focus({ preventScroll: true });

    // Tính theo mốc thời gian thật để không lệch khi chuyển tab
    const endsAt = Date.now() + GAME_SECONDS * 1000;
    timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      $('#time').textContent = left;
      if (left === 0) endGame();
    }, 200);
  });

  star.addEventListener('click', () => {
    $('#score').textContent = ++score;
    burst(star.offsetLeft + 30, star.offsetTop + 30);
    moveStar();
  });
}

/* ---------- Sao chép email ---------- */
$$('button[data-copy]').forEach((button) => {
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = 'Đã sao chép ✓';
    } catch {
      button.textContent = 'Không sao chép được';
    }
    setTimeout(() => { button.textContent = 'Sao chép'; }, 2000);
  });
});

/* ---------- Số đếm tăng dần ---------- */
const countObserver = new IntersectionObserver((entries) => {
  entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    countObserver.unobserve(target);
    if (reduceMotion) return;
    const end = Number(target.dataset.count);
    const startedAt = performance.now();
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - startedAt) / 1200));
      target.textContent = Math.round(end * t);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
});
$$('[data-count]').forEach((el) => countObserver.observe(el));

/* ---------- Form liên hệ: mở ứng dụng email ---------- */
$('#contact-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const data = new FormData(e.target);
  const subject = encodeURIComponent(data.get('subject'));
  const body = encodeURIComponent(`${data.get('message')}\n\n${data.get('name')}`);
  location.href = `mailto:urban.khoa9@gmail.com?subject=${subject}&body=${body}`;
});

$('#year').textContent = new Date().getFullYear();
