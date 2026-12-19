// Portal de Alertín · cliente. Sin dependencias. Todo el texto va con textContent (nunca innerHTML con datos).
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  let csrf = '';
  let yo = null;

  const AVISOS = {
    no_configurado: ['El portal aún no está configurado.', 'mal'],
    entra_primero: ['Entra primero con Google.', ''],
    state: ['El inicio de sesión venció o vino de otro sitio. Vuelve a intentarlo.', 'mal'],
    cancelado: ['Cancelaste el permiso en Google. No se conectó nada.', ''],
    sin_acceso: ['Esa cuenta no tiene acceso al portal. Pídele acceso al administrador.', 'mal'],
    otra_cuenta: ['Autorizaste otra cuenta de Google. Conecta la misma con la que entraste.', 'mal'],
    permiso: ['Google no entregó el permiso pedido. Vuelve a intentarlo y marca la casilla.', 'mal'],
    google: ['Google no respondió. Intenta de nuevo en un minuto.', 'mal'],
  };
  const OKS = { gmail: 'Gmail conectado. Prueba creando un borrador.', drive: 'Drive conectado. Ahora elige la carpeta.' };

  function aviso(texto, tipo = '') {
    const a = $('#aviso');
    a.textContent = texto; a.className = `aviso ${tipo}`; a.hidden = !texto;
    if (texto) a.scrollIntoView({ block: 'nearest' });
  }
  function el(tag, props = {}, hijos = []) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'texto') e.textContent = v; else if (k === 'clase') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
    }
    for (const h of [].concat(hijos)) if (h) e.append(h);
    return e;
  }
  async function api(ruta, cuerpo) {
    const op = cuerpo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-csrf': csrf }, body: JSON.stringify(cuerpo) };
    const r = await fetch(`/portal/api/${ruta}`, { credentials: 'same-origin', ...op });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
    return j;
  }
  const accion = (fn) => async (ev) => {
    ev?.preventDefault?.();
    const b = ev?.submitter || ev?.currentTarget;
    if (b && 'disabled' in b) b.disabled = true;
    try { await fn(); } catch (e) { aviso(e.message, 'mal'); } finally { if (b && 'disabled' in b) b.disabled = false; }
  };
  const vista = (id) => ['#v-cargando', '#v-no-configurado', '#v-entrar', '#v-portal'].forEach((v) => { $(v).hidden = v !== id; });
  function estado(tarjeta, texto, tipo) { const s = $('.estado', tarjeta); s.textContent = texto; s.className = `estado ${tipo || ''}`; tarjeta.classList.toggle('on', tipo === 'on'); }
  const boton = (texto, fn, clase = 'btn chico') => el('button', { clase, type: 'button', texto, onclick: accion(fn) });
  const enlace = (texto, href, clase = 'btn chico') => el('a', { clase, href, texto });

  function pintar() {
    const c = yo.conexiones;
    $('#nombre').textContent = (yo.sesion.nombre || yo.sesion.email).split(' ')[0];
    $('#quien-correo').textContent = yo.sesion.email;
    $('#quien').hidden = false;

    // Gmail
    const tg = $('#t-gmail'), ag = $('.acciones', tg);
    ag.replaceChildren();
    if (c.gmail.conectado) {
      estado(tg, 'Conectado', 'on');
      $('.det', tg).textContent = c.gmail.error || 'Cuando le pidas un correo a Alertín por tu WhatsApp, el borrador queda en tu Gmail.';
      ag.append(boton('Probar', async () => { const r = await api('gmail/probar', {}); aviso('Borrador de prueba creado en tu Gmail. Ábrelo en Borradores.', 'ok'); window.open(r.link, '_blank', 'noopener'); }),
        boton('Desconectar', desconectarGoogle, 'btn chico sec'));
    } else {
      estado(tg, c.gmail.error ? 'Revocado' : 'Sin conectar', c.gmail.error ? 'mal' : '');
      $('.det', tg).textContent = c.gmail.error || '';
      ag.append(enlace('Conectar', '/portal/google/entrar?para=gmail'));
    }

    // Drive
    const td = $('#t-drive'), ad = $('.acciones', td);
    ad.replaceChildren(); $('.archivos', td).hidden = true;
    $('#f-carpeta').hidden = !c.drive.conectado;
    if (c.drive.conectado) {
      estado(td, c.drive.carpeta ? 'Conectado' : 'Falta carpeta', c.drive.carpeta ? 'on' : '');
      $('.det', td).textContent = c.drive.carpeta ? `Carpeta: ${c.drive.carpeta.nombre}` : 'Pega el enlace de la carpeta que Alertín puede leer.';
      if (c.drive.carpeta) ad.append(boton('Probar', async () => {
        const r = await api('drive/probar', {});
        const ul = $('.archivos', td);
        ul.replaceChildren(...(r.archivos.length ? r.archivos.map((f) => el('li', { texto: `${f.nombre} · ${f.fecha}` })) : [el('li', { texto: 'La carpeta está vacía.' })]));
        ul.hidden = false;
      }));
      ad.append(boton('Desconectar', desconectarGoogle, 'btn chico sec'));
    } else {
      estado(td, c.drive.error ? 'Revocado' : 'Sin conectar', c.drive.error ? 'mal' : '');
      $('.det', td).textContent = '';
      ad.append(enlace('Conectar', '/portal/google/entrar?para=drive'));
    }

    // WhatsApp
    const tw = $('#t-whatsapp'), aw = $('.acciones', tw);
    aw.replaceChildren();
    $('#f-codigo').hidden = true;
    if (c.whatsapp.vinculado) {
      estado(tw, c.whatsapp.cargo ? 'Vinculado' : 'Falta cargo', c.whatsapp.cargo ? 'on' : '');
      $('.det', tw).textContent = `${c.whatsapp.telefono} · ${c.whatsapp.cargo ? `${c.whatsapp.cargo.cargo_nombre} en la obra demo` : 'un administrador tiene que asignarte el cargo en la obra'}${c.whatsapp.numero_alertin ? ` · Escríbele a Alertín al ${c.whatsapp.numero_alertin}` : ''}`;
      $('#f-telefono').hidden = true;
      aw.append(boton('Desvincular', async () => { await api('whatsapp/desvincular', {}); await cargar(); aviso('WhatsApp desvinculado.', 'ok'); }, 'btn chico sec'));
    } else {
      estado(tw, 'Sin vincular', '');
      $('.det', tw).textContent = c.whatsapp.disponible
        ? `Te mandamos un código por WhatsApp.${c.whatsapp.numero_alertin ? ` Si no te llega, escríbele primero a Alertín al ${c.whatsapp.numero_alertin}.` : ''}`
        : 'El WhatsApp de Alertín no está configurado en este servidor.';
      $('#f-telefono').hidden = !c.whatsapp.disponible;
    }

    // Llamadas
    const tl = $('#t-llamada');
    estado(tl, c.llamada.conectado ? 'Conectado' : 'Sin conectar', c.llamada.conectado ? 'on' : '');
    $('.det', tl).textContent = c.llamada.conectado ? `Número de Alertín: ${c.llamada.numero_alertin}${c.llamada.conversacional ? ' · llamada conversacional activa' : ''}` : 'Las llamadas no están configuradas en este servidor.';

    // BIM
    const tb = $('#t-bim');
    estado(tb, c.bim.modo === 'real' ? 'Conectado' : 'Respaldo local', c.bim.modo === 'real' ? 'on' : '');
    $('.det', tb).textContent = c.bim.modo === 'real' ? `Obra ${c.bim.obra}. La credencial es de la obra y no se muestra.` : 'Sin conexión: Alertín usa la lámina local de la demo.';

    // Otros
    $('#otros').replaceChildren(...c.otros.map((o) => el('article', { clase: 'otro' }, [
      o.logo ? el('img', { src: o.logo, alt: '' }) : el('span', { clase: 'mono', texto: o.nombre[0] }),
      el('div', {}, [
        el('h3', { texto: o.nombre }), el('p', { texto: o.categoria }),
        o.solicitado ? el('p', { texto: `Solicitado el ${o.solicitado.slice(0, 10)}` })
          : boton('Solicitar conexión', async () => { await api('solicitar', { conector: o.id }); await cargar(); aviso(`Solicitud de ${o.nombre} registrada.`, 'ok'); }, 'btn sec'),
      ]),
    ])));

    $('#v-admin').hidden = !yo.sesion.admin;
    if (yo.sesion.admin) cargarAdmin().catch((e) => aviso(e.message, 'mal'));
  }

  async function desconectarGoogle() {
    if (!confirm('Desconectar revoca el permiso de Google completo: Gmail y Drive. ¿Seguimos?')) return;
    await api('google/desconectar', {}); await cargar(); aviso('Google desconectado y permiso revocado.', 'ok');
  }

  async function cargarAdmin() {
    const a = await api('admin');
    const opciones = (actual) => {
      const s = el('select', { 'aria-label': 'Cargo en la obra' }, [el('option', { value: '', texto: 'Sin cargo' })]);
      for (const c of a.cargos) { const o = el('option', { value: c.persona_id, texto: `${c.cargo_nombre} (perfil ${c.perfil})` }); if (actual === c.persona_id) o.selected = true; s.append(o); }
      return s;
    };
    $('#tabla-usuarios tbody').replaceChildren(...a.usuarios.map((u) => {
      const sel = u.telefono ? opciones(u.cargo?.persona_id) : null;
      if (sel) sel.addEventListener('change', accion(async () => { await api('admin/cargo', { usuario: u.usuario, persona_id: sel.value || null }); aviso('Cargo actualizado.', 'ok'); }));
      return el('tr', {}, [
        el('td', {}, [el('strong', { texto: u.nombre || u.email }), el('div', { clase: 'mut', texto: `${u.email}${u.admin ? ' · admin' : ''}` })]),
        el('td', { texto: u.gmail ? 'Sí' : 'No' }),
        el('td', { texto: u.drive ? (u.carpeta ? `Sí · ${u.carpeta}` : 'Sí · sin carpeta') : 'No' }),
        el('td', { texto: u.telefono || '—' }),
        el('td', {}, sel || el('span', { clase: 'mut', texto: 'Sin WhatsApp' })),
        el('td', {}, u.telefono ? boton('Desvincular', async () => { if (!confirm('¿Desvincular el WhatsApp de esta persona?')) return; await api('admin/desvincular', { usuario: u.usuario }); await cargar(); }, 'link') : null),
      ]);
    }));
    $('#solicitudes').replaceChildren(...(a.solicitudes.length ? a.solicitudes.map((s) => el('li', { texto: `${s.nombre} · ${s.email} · ${s.fecha.slice(0, 16).replace('T', ' ')}` })) : [el('li', { clase: 'mut', texto: 'Sin solicitudes.' })]));
  }

  async function cargar() {
    yo = await api('yo');
    if (!yo.configurado) { $('#faltan').textContent = yo.faltan.join(', '); return vista('#v-no-configurado'); }
    if (!yo.sesion) { $('#quien').hidden = true; return vista('#v-entrar'); }
    csrf = yo.csrf;
    vista('#v-portal');
    pintar();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const q = new URLSearchParams(location.search);
    if (q.get('aviso') && AVISOS[q.get('aviso')]) aviso(...AVISOS[q.get('aviso')]);
    if (q.get('ok') && OKS[q.get('ok')]) aviso(OKS[q.get('ok')], 'ok');
    if (q.toString()) history.replaceState(null, '', '/portal');

    $('#salir').addEventListener('click', accion(async () => { await api('salir', {}); location.href = '/portal'; }));
    $('#f-carpeta').addEventListener('submit', accion(async () => { const r = await api('drive/carpeta', { carpeta: $('#carpeta').value }); $('#carpeta').value = ''; await cargar(); aviso(`Carpeta «${r.carpeta.nombre}» lista.`, 'ok'); }));
    $('#f-telefono').addEventListener('submit', accion(async () => {
      const r = await api('whatsapp/codigo', { telefono: $('#telefono').value });
      $('#f-codigo').hidden = false; $('#codigo').focus();
      aviso(`Te mandamos un código al ${r.enmascarado}. Vence en 10 minutos.`, 'ok');
    }));
    $('#f-codigo').addEventListener('submit', accion(async () => {
      const r = await api('whatsapp/verificar', { codigo: $('#codigo').value });
      $('#codigo').value = ''; $('#telefono').value = '';
      await cargar();
      aviso(r.cargo ? `WhatsApp vinculado como ${r.cargo.cargo_nombre}.` : 'WhatsApp vinculado. Falta que un administrador te asigne el cargo.', 'ok');
    }));
    $('#borrar-cuenta').addEventListener('click', accion(async () => {
      if (!confirm('Se revocan tus permisos de Google y se borra todo lo que el portal guarda de ti. ¿Borrar?')) return;
      await api('cuenta/borrar', {}); location.href = '/portal';
    }));
    cargar().catch((e) => { vista('#v-entrar'); aviso(e.message, 'mal'); });
  });
})();
