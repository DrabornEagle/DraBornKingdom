import '@fontsource/cinzel/latin-800.css'
import '@fontsource/cinzel/latin-ext-800.css'
import '@fontsource-variable/manrope'
import './style.css'
import './hud.css'
import './season.css'
import { editControls, editing, layoutAction } from './layout.js'
import { toggleFull, orientation } from './fullscreen.js'
import {
  $,
  icon,
  btn,
  toast,
  read,
  store,
  prefs,
  auth,
  panel,
  close,
  open,
  api,
  apiBase,
  unlock,
  refreshAudio,
  sound,
  music
} from './ui.js'
import { classes } from './rules.js'
document.querySelectorAll('[data-i]').forEach((e) => (e.outerHTML = icon(e.dataset.i)))
const art = (i) => '<img alt="" src="./portrait-' + i + '.webp">'
let game = null,
  fun = read('fun', false),
  code = read('code', 'SAFAK'),
  offline = false,
  online = null,
  loading = false,
  updateReady = false
function profile() {
  $('#profile img').src = './portrait-' + prefs.kind + '.webp'
  $('#profile b').textContent = auth.name || 'Misafir'
  $('#profile small').textContent = auth.name ? classes[prefs.kind] : 'Giriş yap'
}
profile()
refreshAudio()
for (let n = 0; n < 47; n++) {
  let a = document.createElement('b')
  a.style.cssText =
    'left:' +
    Math.random() * 100 +
    '%;bottom:' +
    Math.random() * 87 +
    '%;animation-delay:-' +
    Math.random() * 12 +
    's;animation-duration:' +
    (6 + Math.random() * 9) +
    's'
  $('.motes').append(a)
}
async function status() {
  try {
    online =
      (await (await fetch(apiBase + '/health', { signal: AbortSignal.timeout(6500) })).json()).capacity === 5
  } catch {
    online = false
  }
  $('#net').className = online ? 'online' : 'offline'
  $('#net').innerHTML = '<em></em>' + (online ? 'Sunucu çevrimiçi' : 'Çevrimdışı')
}
status()
function lobby() {
  panel(
    'Dünyaya Katıl',
    `
 <div class="identity">${art(prefs.kind)}<div><b>${classes[prefs.kind]}</b><small>${auth.name || 'Misafir'}</small></div>${btn('chars', 'Değiştir', 'shield')}</div>
 <div class="modes"><label>Oyun modu</label>
 <div class="pair">${btn('survival', 'Hayatta Kalma', 'swords', fun ? '' : 'selected')}${btn('fun', 'Eğlence', 'sparkles', fun ? 'selected' : '')}</div>
 <p>${fun ? 'Tüm eşyalar sınırsız. Harita menüsünden boss çağırabilir, saati değiştirebilirsin.' : 'Kaynak topla, ekipman üret ve Şafak Kalesi’ndeki görevleri tamamla.'}</p></div><div class="connect">
 <div class="pair">${btn('online', 'Çevrimiçi', 'globe', offline ? '' : 'selected')}${btn('offline', 'Tek oyuncu', 'wifi-off', offline ? 'selected' : '')}</div>
 ${offline ? '<p>Dünya bu cihazda saklanır.</p>' : '<label for="code">Dünya kodu</label><input id="code" autocomplete="off" maxlength="12" autocapitalize="characters" value="' + code + '"><p>Aynı kod ve mod ile 5 kişi birlikte oynayabilir. Yeni bir dünya için kodu değiştir.</p>'}
 </div>${btn('go', 'Maceraya Başla', 'swords', 'primary')}`,
    'lobby'
  )
}
function chars() {
  panel(
    'Karakterler',
    `<div class="heroes">${classes.map((name, i) => `<button class="${prefs.kind === i ? 'selected' : ''}" data-do="choose/${i}">${art(i)}<b>${name}</b><small>${['Kılıç', 'Yay', 'Asa'][i]} · +%20 hasar</small></button>`).join('')}</div>
 <p>${['Şafak Muhafızı, ağır zırhı ve parlayan kılıcıyla yakın dövüşte öne çıkar.', 'Ormanın izini sürer. Uzak hedefleri rüzgâr kadar hızlı oklarla vurur.', 'Gök kristallerinden aldığı gücü asasının ucunda toplar.'][prefs.kind]}</p>${btn('lobby', 'Devam Et', 'arrow-right', 'primary')}`,
    'wide'
  )
}
function account(register = false) {
  if (auth.token)
    return panel(
      'Hesabım',
      `<div class="identity">${art(prefs.kind)}<b>${auth.name}</b></div><p>Hayatta kalma ilerlemen bu hesaba kaydedilir.</p>${btn('logout', 'Çıkış yap', 'log-out')}`
    )
  panel(
    register ? 'Kayıt Ol' : 'Giriş Yap',
    `
 <div class="identity">${art(prefs.kind)}<span><b>Şafak Kalesi</b><small>İlerlemeni sakla ve arkadaşlarına katıl.</small></span></div>
 <form id="login"><label for="username">Kullanıcı adı</label><input id="username" required minlength="3" maxlength="16" autocomplete="username" autocapitalize="off" placeholder="3–16 karakter">
 <label for="pass">Parola</label><input required type="password" minlength="8" maxlength="100" autocomplete="${register ? 'new-password' : 'current-password'}" id="pass" placeholder="En az 8 karakter">
 <button class="primary">${icon(register ? 'user-plus' : 'lock-keyhole')}${register ? 'Kayıt Ol' : 'Giriş Yap'}</button></form>
 ${btn(register ? 'account' : 'register', register ? 'Hesabım var' : 'Yeni hesap oluştur', null, 'link')}`
  )
  $('#login').onsubmit = async (e) => {
    e.preventDefault()
    let form = e.target,
      name = $('#username').value.toLowerCase().trim(),
      password = $('#pass').value
    form.querySelector('button').disabled = true
    try {
      let v = await api(register ? 'register' : 'login', { name, password })
      if (!form.isConnected) return
      Object.assign(auth, { name, token: v.token })
      store('auth', auth)
      if (v.save) store('hero:' + name, v.save)
      profile()
      close()
      toast('Hoş geldin, ' + name)
    } catch (err) {
      toast(err.message)
    } finally {
      form.querySelector('button').disabled = false
    }
  }
}
async function friends() {
  if (!auth.token)
    return panel(
      'Arkadaşlar',
      '<p>Arkadaş eklemek, çevrimiçi durumunu görmek ve aynı dünyaya katılmak için giriş yap.</p>' +
        btn('account', 'Giriş Yap', 'user-round', 'primary') +
        btn('register', 'Kayıt Ol', 'user-plus', 'link')
    )
  panel(
    'Arkadaşlar',
    `<form id="invite" class="line"><input id="other" maxlength="16" placeholder="Arkadaşının kullanıcı adı" required><button aria-label="Davet et">${icon('user-plus')} Ekle</button></form><div id="list">Yükleniyor…</div>${btn('friends', 'Yenile', 'rotate-ccw', 'link')}`
  )
  let list = $('#list')
  $('#invite').onsubmit = async (e) => {
    e.preventDefault()
    try {
      await api('invite', { other: $('#other').value })
      friends()
    } catch (err) {
      toast(err.message)
    }
  }
  let data = await api('friends')
  list.innerHTML =
    data.list
      .map(
        ({ name, status, key }) =>
          `<div class="line"><span><b>${name}</b><small>${key ? key.slice(2) + ' · ' + (key[0] === 'F' ? 'Eğlence' : 'Hayatta Kalma') : status === 'sent' ? 'İstek gönderildi' : status === 'pending' ? 'İstek geldi' : 'Çevrimdışı'}</small></span>${key ? btn('join/' + key, 'Katıl', 'arrow-right') : status === 'pending' ? btn('accept/' + name, 'Kabul', 'check') : ''}${btn('remove/' + name, '', 'x')}</div>`
      )
      .join('') || '<p>Henüz arkadaş eklemedin.</p>'
}
function settings() {
  const toggle = (key, label, i) =>
    '<button class="switch" role="switch" aria-checked="' +
    prefs[key] +
    '" data-do="switch/' +
    key +
    '">' +
    icon(i) +
    label +
    '<i></i></button>'
  panel(
    'Ayarlar',
    `
<div class="settingGroup"><label>Görüntü kalitesi</label><div class="triple">${['Akıcı', 'Dengeli', 'Ultra'].map((v, k) => btn('quality/' + k, v, null, prefs.quality === k ? 'selected' : '')).join('')}</div>
 ${toggle('lighting', 'Işıklandırma', 'sun-medium')}${toggle('shadows', 'Gölgeler', 'eclipse')}
 ${btn('arrange', 'Düğmeleri düzenle', 'move', 'editAction')}</div><div class="settingGroup">
 ${[
   ['music', 'Müzik'],
   ['sfx', 'Efektler'],
   ['look', 'Kamera hassasiyeti']
 ]
   .map(
     ([k, v]) =>
       `<label>${v}<input type="range" min="0" max="100" data-pref="${k}" value="${prefs[k]}"></label>`
   )
   .join('')}
 ${location.hostname !== 'appassets.androidplatform.net' ? toggle('autoFull', 'Yatayda tam ekran', 'smartphone') : ''}
 <div class="pair">${btn('mute', prefs.mute ? 'Sesi aç' : 'Sessize al', prefs.mute ? 'volume-x' : 'volume-2')}${btn('fullscreen', 'Tam ekran', 'maximize')}</div>
 ${btn('help', 'Nasıl oynanır?', 'gamepad-2', 'link')}</div>`,
    'preferences'
  )
}
function help() {
  panel(
    'Kontroller',
    `<p><b>Telefon</b> · Sol çubukla yürü, sağ alanda sürükleyerek bak. Kılıç düğmesiyle vur, kaz, yerleştir veya ye. El düğmesiyle konuş.</p><p><b>Bilgisayar</b> · WASD hareket, Shift koşu, boşluk zıplama. Sürükleyerek bak, sol tıkla kullan. Sağ tık fareyi kilitler. Esc serbest bırakır.</p><p>1–6 eşya · E konuş · B çanta · C üretim · M harita · V kamera · J görevler · Esc menü</p><p>Kazmayı seçip bloklara bak. Topladığın malzemeyi çantadan kuşanarak yerleştir. Kalede zemin korumalıdır. Açlığını elma ve azıkla gider.</p>${btn('close', 'Anladım', 'check', 'primary')}`
  )
}
async function start() {
  if (loading) return
  if (!offline && !/^[A-Z0-9]{3,12}$/.test(code)) return toast('3–12 harf veya rakamdan oluşan bir kod gir.')
  loading = true
  store('code', code)
  store('fun', fun)
  panel(
    'Şafak Krallığı',
    '<div class="loading"><img src="./title.webp" alt=""><div></div><p>Dünya hazırlanıyor…</p></div>'
  )
  try {
    let { Game } = await import('./game.js')
    game = new Game({ fun, code, offline, leave, settings, help })
    await game.start()
    close()
    $('#home').hidden = true
    $('#world').hidden = false
  } catch (e) {
    game?.destroy()
    game = null
    toast(e.message)
    lobby()
    console.error(e)
  } finally {
    loading = false
  }
}
function leave() {
  game?.destroy()
  game = null
  close()
  $('#home').hidden = false
  $('#world').hidden = true
  music('day')
  profile()
  status()
  if (updateReady) location.reload()
}
function news() {
  panel(
    'Fırtına Çağı',
    `<img class="seasonArt" src="./tempest.webp" alt="Yanardağ Ayı ve hortum"><div><small>YENİ SEZON · v0.2</small><p>Güneş batınca göğe bak. Beş Ay canavarından biri uyanacak. Şimşek Anka, Köz Devi ve Çöl Hükümdarı seni bekliyor.</p></div><p>3D haritada hortumu takip et. Yerde ışıklı bir çember belirdiğinde uzaklaş. Eğlence modunda Bosslar ve Hava menüsünden olayları kendin başlatabilirsin.</p>${btn('lobby', 'Dünyaya Katıl', 'swords', 'primary')}`
  )
}
const repo = 'https://github.com/DrabornEagle/DraBornKingdom'
function update() {
  panel(
    'DraBorn Kingdom',
    `<div class="identity">${art(0)}<span><b>v0.2 · Fırtına Çağı</b><small>Web ve Android</small></span></div><p>Başlatıcı, açılışta GitHub üzerinden yeni oyun dosyalarını denetler. Etkin oyun sırasında güncellemeler ana menüye dönene kadar bekler.</p><a class="primary" href="${repo}/releases/latest/download/DraBornKingdom.apk">${icon('smartphone')} Android APK</a><a class="link" href="${repo}" target="_blank" rel="noopener">GitHub</a>`
  )
}
function select(a, b) {
  if (a === 'survival' || a === 'fun') fun = a === 'fun'
  if (a === 'online' || a === 'offline') offline = a === 'offline'
  lobby()
}
async function action(id) {
  if (loading) return
  let [a, b] = id.split('/')
  if (editing()) return layoutAction(a === 'close' ? 'cancel-layout' : a)
  if (a === 'arrange') return editControls(game)
  if (a === 'switch' && ['lighting', 'shadows', 'autoFull'].includes(b)) {
    prefs[b] = !prefs[b]
    store('prefs', prefs)
    if (b === 'autoFull') orientation(true)
    else if (game) {
      game.view.configure(prefs)
      game.previewSize = performance.now()
    }
    document.querySelector('[data-do="' + id + '"]').setAttribute('aria-checked', prefs[b])
    return
  }
  if (a === 'close') {
    if (game?.disconnected) return leave()
    close()
    return
  }
  if (a === 'settings') return settings()
  if (a === 'help') return help()
  if (a === 'quality') {
    prefs.quality = Number(b)
    store('prefs', prefs)
    game?.view.configure(prefs)
    if (game) game.previewSize = performance.now()
    return settings()
  }
  if (a === 'mute') {
    prefs.mute = !prefs.mute
    refreshAudio()
    store('prefs', prefs)
    if (open()) settings()
    return
  }
  if (a === 'fullscreen') return toggleFull()
  if (game) return game.action(a, b)
  if (a === 'lobby') {
    offline = online === false
    return lobby()
  }
  if (a === 'chars') return chars()
  if (a === 'choose') {
    prefs.kind = +b
    store('prefs', prefs)
    profile()
    return chars()
  }
  if (a === 'account' || a === 'register') return account(a === 'register')
  if (a === 'logout') {
    await api('logout').catch(() => {})
    delete auth.name
    delete auth.token
    store('auth', {})
    profile()
    return close()
  }
  if (a === 'friends') return friends()
  if (a === 'remove' || a === 'accept') {
    await api(a, { other: b })
    return friends()
  }
  if (a === 'news') return news()
  if (a === 'update') return update()
  if (a === 'join') {
    fun = b[0] === 'F'
    code = b.slice(2)
    offline = false
    return start()
  }
  if (a === 'go') return start()
  select(a, b)
}
document.addEventListener('keydown', unlock, { once: true })
document.addEventListener('pointerdown', unlock, { once: true })
document.addEventListener('click', (e) => {
  let a = e.target.closest('[data-do]')?.dataset.do
  if (a) {
    unlock()
    sound('click')
    action(a).catch((err) => toast(err.message))
  }
  if (e.target === $('#veil') && !editing() && !loading && !game?.disconnected) close()
})
document.addEventListener('input', (e) => {
  let k = e.target.dataset.pref
  if (k) {
    prefs[k] = +e.target.value
    store('prefs', prefs)
    if (k === 'music' || k === 'sfx') refreshAudio()
  }
  if (e.target.id === 'code') e.target.value = code = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !loading) {
    if (editing()) return layoutAction('cancel-layout')
    if (game?.disconnected) leave()
    else if (open()) close()
    else game?.action('pause')
  }
})
if (
  import.meta.env.PROD &&
  'serviceWorker' in navigator &&
  location.hostname !== 'appassets.androidplatform.net'
) {
  navigator.serviceWorker
    .register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then(async () => {
      let reg = await navigator.serviceWorker.ready
      reg.active?.postMessage('check')
    })
    .catch(() => {})
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data === 'updated') {
      if (game || loading) updateReady = true
      else location.reload()
    }
  })
}
