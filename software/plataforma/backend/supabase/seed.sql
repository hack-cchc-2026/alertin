-- seed.sql · GENERADO por scripts/generar_seed.py. No editar a mano.
-- TODO ES FICTICIO: personas, correos, teléfonos (+56 9 5555 = prueba, no marcar), obras y eventos.
-- Fuentes: docs/arquitectura/PERMISOS.md §2 y software/agente/datos/obras-ficticias/personas.json

begin;

-- Catálogos
insert into public.clases_informacion (codigo, nombre, descripcion, voz, siempre_pasa) values ('C0', 'Seguridad', 'Riesgos, alertas, procedimientos, emergencias', true, true);
insert into public.clases_informacion (codigo, nombre, descripcion, voz, siempre_pasa) values ('C1', 'Operación del día', 'Tarea, ubicación, cuadrilla, materiales listos', true, false);
insert into public.clases_informacion (codigo, nombre, descripcion, voz, siempre_pasa) values ('C2', 'Técnico', 'Planos, cantidades, rendimientos, programa semanal', true, false);
insert into public.clases_informacion (codigo, nombre, descripcion, voz, siempre_pasa) values ('C3', 'Gestión', 'Programa maestro, avance global, subcontratos sin montos', true, false);
insert into public.clases_informacion (codigo, nombre, descripcion, voz, siempre_pasa) values ('C4', 'Comercial', 'Presupuesto, precios, contratos, estados de pago, utilidad', false, false);
insert into public.clases_informacion (codigo, nombre, descripcion, voz, siempre_pasa) values ('C5', 'Personal', 'Remuneraciones, licencias, salud', false, false);
insert into public.cargos (codigo, slug, nombre, nivel) values ('MAN', 'mandante', 'Mandante', 'N1');
insert into public.cargos (codigo, slug, nombre, nivel) values ('ITO', 'ito', 'Inspección técnica de obra', 'N2');
insert into public.cargos (codigo, slug, nombre, nivel) values ('PRY', 'proyectista', 'Proyectista', 'N3');
insert into public.cargos (codigo, slug, nombre, nivel) values ('GP', 'gerente_proyecto', 'Gerente de proyecto', 'N1');
insert into public.cargos (codigo, slug, nombre, nivel) values ('AO', 'administrador_obra', 'Administrador de obra', 'N2');
insert into public.cargos (codigo, slug, nombre, nivel) values ('OT', 'oficina_tecnica', 'Oficina técnica', 'N3');
insert into public.cargos (codigo, slug, nombre, nivel) values ('JT', 'jefe_terreno', 'Jefe de terreno', 'N3');
insert into public.cargos (codigo, slug, nombre, nivel) values ('PR', 'prevencionista', 'Prevencionista', 'N3');
insert into public.cargos (codigo, slug, nombre, nivel) values ('CAL', 'calidad', 'Encargado de calidad', 'N3');
insert into public.cargos (codigo, slug, nombre, nivel) values ('ADM', 'administrativo', 'Administrativo de obra', 'N3');
insert into public.cargos (codigo, slug, nombre, nivel) values ('BOD', 'bodeguero', 'Bodeguero', 'N4');
insert into public.cargos (codigo, slug, nombre, nivel) values ('CAP', 'capataz', 'Capataz', 'N4');
insert into public.cargos (codigo, slug, nombre, nivel) values ('MAE', 'maestro', 'Maestro', 'N5');
insert into public.cargos (codigo, slug, nombre, nivel) values ('SUB', 'subcontratista', 'Personal de subcontrato', 'N5');
insert into public.cargos (codigo, slug, nombre, nivel) values ('PRA', 'practicante', 'Practicante', 'N4');
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('utilidad_gg', 'utilidad, imprevistos, GG oficina', 'C4', 1);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('costo_directo', 'APU y precios', 'C4', 2);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('cubicaciones', 'cubicaciones', 'C2', 3);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('rendimientos', 'unidades físicas', 'C2', 4);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('contrato_principal', 'contrato principal', 'C4', 5);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('subcontratos_montos', 'subcontratos montos', 'C4', 6);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('estados_pago', 'estados pago', 'C4', 7);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('tratos', 'tratos', 'C4', 8);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('programa_maestro', 'programa maestro', 'C3', 9);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('programa_semanal', 'programa semanal', 'C2', 10);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('plan_del_dia', 'tarea de hoy', 'C1', 11);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('avance_fisico', 'avance fisico', 'C3', 12);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('planos_vigentes', 'planos vigentes', 'C2', 13);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('rdi_cambios', 'rdi cambios', 'C2', 14);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('calidad', 'protocolos, ensayos, NC', 'C2', 15);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('seguridad', 'riesgos, procedimientos, alertas', 'C0', 16);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('incidentes', 'incidentes', 'C3', 17);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('libro_obra', 'libro obra', 'C3', 18);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('bodega', 'stock, quién pidió, ubicación', 'C1', 19);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('dotacion_asistencia', 'dotacion asistencia', 'C3', 20);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('remuneraciones', 'remuneraciones', 'C5', 21);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('datos_sensibles', 'licencias, salud', 'C5', 22);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('conocimiento_aprobado', 'lo que enseñó un maestro', 'C1', 23);
insert into public.tipos_dato (codigo, nombre, clase, orden) values ('conocimiento_pendiente', 'conocimiento pendiente', 'C1', 24);

-- Matriz tipo × cargo, versión v1-2026-12-16 (PERMISOS.md §2; practicante según §6)
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'MAN', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'ITO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'GP', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'AO', 'P', 'resumen');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'OT', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'JT', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'PR', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'CAP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'MAN', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'ITO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'OT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'JT', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'PR', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'CAP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'MAN', 'P', 'resumen');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'ITO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'PRY', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'OT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'JT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'PR', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'CAL', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'CAP', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'MAN', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'ITO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'OT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'JT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'PR', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'CAP', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'MAE', 'P', 'cuadrilla');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'MAN', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'ITO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'GP', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'OT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'JT', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'PR', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'CAP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'MAN', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'ITO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'AO', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'OT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'JT', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'PR', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'CAP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'MAN', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'ITO', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'OT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'JT', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'PR', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'CAP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'MAN', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'ITO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'OT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'JT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'PR', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'ADM', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'CAP', 'P', 'cuadrilla');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'MAE', 'P', 'persona');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'MAN', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'ITO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'PRY', 'P', 'resumen');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'AO', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'OT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'JT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'PR', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'CAL', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'CAP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'MAN', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'ITO', 'P', 'resumen');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'GP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'OT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'JT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'PR', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'CAL', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'CAP', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'MAN', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'ITO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'GP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'OT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'JT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'PR', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'CAL', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'CAP', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'MAE', 'P', 'cuadrilla');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'SUB', 'P', 'persona');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'MAN', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'ITO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'OT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'JT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'PR', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'CAL', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'CAP', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'MAN', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'ITO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'PRY', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'OT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'JT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'PR', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'CAL', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'CAP', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'MAE', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'MAN', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'ITO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'PRY', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'OT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'JT', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'PR', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'CAL', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'CAP', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'MAN', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'ITO', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'PRY', 'P', 'resumen');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'OT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'JT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'PR', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'CAL', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'CAP', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'MAN', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'ITO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'OT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'JT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'PR', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'CAL', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'ADM', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'BOD', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'CAP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'MAE', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'SUB', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'MAN', 'P', 'resumen');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'ITO', 'P', 'resumen');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'OT', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'JT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'PR', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'ADM', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'CAP', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'MAE', 'P', 'persona');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'MAN', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'ITO', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'PRY', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'AO', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'OT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'JT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'PR', 'P', 'resumen');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'CAL', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'CAP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'MAN', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'ITO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'GP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'OT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'JT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'PR', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'BOD', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'CAP', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'MAN', 'P', 'resumen');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'ITO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'GP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'OT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'JT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'PR', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'ADM', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'CAP', 'P', 'cuadrilla');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'MAE', 'P', 'persona');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'MAN', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'ITO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'GP', 'P', 'resumen');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'AO', 'P', 'resumen');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'OT', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'JT', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'PR', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'ADM', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'CAP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'MAE', 'P', 'persona');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'MAN', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'ITO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'GP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'AO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'OT', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'JT', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'PR', 'P', 'resumen');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'ADM', 'E', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'CAP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'MAE', 'P', 'persona');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'MAN', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'ITO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'GP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'OT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'JT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'PR', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'CAL', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'BOD', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'CAP', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'MAE', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'MAN', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'ITO', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'PRY', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'GP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'AO', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'OT', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'JT', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'PR', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'CAL', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'ADM', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'BOD', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'CAP', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'MAE', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'SUB', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'utilidad_gg', 'PRA', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'costo_directo', 'PRA', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'cubicaciones', 'PRA', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rendimientos', 'PRA', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'contrato_principal', 'PRA', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'subcontratos_montos', 'PRA', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'estados_pago', 'PRA', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'tratos', 'PRA', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_maestro', 'PRA', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'programa_semanal', 'PRA', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'plan_del_dia', 'PRA', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'avance_fisico', 'PRA', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'planos_vigentes', 'PRA', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'rdi_cambios', 'PRA', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'calidad', 'PRA', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'seguridad', 'PRA', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'incidentes', 'PRA', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'libro_obra', 'PRA', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'bodega', 'PRA', 'P', 'frente');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'dotacion_asistencia', 'PRA', 'P', 'cuadrilla');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'remuneraciones', 'PRA', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'datos_sensibles', 'PRA', 'N', null);
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_aprobado', 'PRA', 'V', 'obra');
insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ('v1-2026-12-16', 'conocimiento_pendiente', 'PRA', 'N', null);

-- Regla gruesa cargo × clase (derivada de la matriz: el nivel más alto por clase; C0 siempre pasa)
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('MAN', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('MAN', 'C1', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('MAN', 'C2', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('MAN', 'C3', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('MAN', 'C4', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('MAN', 'C5', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('ITO', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('ITO', 'C1', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('ITO', 'C2', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('ITO', 'C3', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('ITO', 'C4', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('ITO', 'C5', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PRY', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PRY', 'C1', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PRY', 'C2', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PRY', 'C3', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PRY', 'C4', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PRY', 'C5', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('GP', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('GP', 'C1', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('GP', 'C2', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('GP', 'C3', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('GP', 'C4', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('GP', 'C5', 'P', 'resumen');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('AO', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('AO', 'C1', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('AO', 'C2', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('AO', 'C3', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('AO', 'C4', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('AO', 'C5', 'P', 'resumen');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('OT', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('OT', 'C1', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('OT', 'C2', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('OT', 'C3', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('OT', 'C4', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('OT', 'C5', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('JT', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('JT', 'C1', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('JT', 'C2', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('JT', 'C3', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('JT', 'C4', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('JT', 'C5', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PR', 'C0', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PR', 'C1', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PR', 'C2', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PR', 'C3', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PR', 'C4', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PR', 'C5', 'P', 'resumen');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('CAL', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('CAL', 'C1', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('CAL', 'C2', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('CAL', 'C3', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('CAL', 'C4', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('CAL', 'C5', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('ADM', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('ADM', 'C1', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('ADM', 'C2', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('ADM', 'C3', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('ADM', 'C4', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('ADM', 'C5', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('BOD', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('BOD', 'C1', 'E', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('BOD', 'C2', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('BOD', 'C3', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('BOD', 'C4', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('BOD', 'C5', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('CAP', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('CAP', 'C1', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('CAP', 'C2', 'P', 'frente');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('CAP', 'C3', 'P', 'frente');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('CAP', 'C4', 'P', 'cuadrilla');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('CAP', 'C5', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('MAE', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('MAE', 'C1', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('MAE', 'C2', 'P', 'cuadrilla');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('MAE', 'C3', 'P', 'persona');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('MAE', 'C4', 'P', 'persona');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('MAE', 'C5', 'P', 'persona');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('SUB', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('SUB', 'C1', 'P', 'persona');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('SUB', 'C2', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('SUB', 'C3', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('SUB', 'C4', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('SUB', 'C5', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PRA', 'C0', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PRA', 'C1', 'V', 'obra');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PRA', 'C2', 'P', 'frente');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PRA', 'C3', 'P', 'frente');
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PRA', 'C4', 'N', null);
insert into public.permisos_clase (cargo, clase, nivel, alcance) values ('PRA', 'C5', 'N', null);

-- Empresa y obras (ficticias)
insert into public.empresas (id, nombre, tipo) values ('EMP-1', 'Constructora Andes (ficticia)', 'constructora');
insert into public.obras (id, empresa_id, nombre, detalle, estado, pausada, ficticia) values ('CCHC', 'EMP-1', 'Obra Sede CChC (demo)', 'Apoquindo 6750 · 22 pisos + 9 subterráneos · modelo de referencia, datos de obra ficticios', 'activa', false, true);
insert into public.obras (id, empresa_id, nombre, detalle, estado, pausada, ficticia) values ('A', 'EMP-1', 'Edificio Las Acacias', 'Ñuñoa · 14 pisos · obra gruesa (ficticio)', 'activa', false, true);
insert into public.obras (id, empresa_id, nombre, detalle, estado, pausada, ficticia) values ('B', 'EMP-1', 'Bodegas Quilicura', 'Quilicura · naves industriales (ficticio)', 'activa', false, true);
insert into public.obras (id, empresa_id, nombre, detalle, estado, pausada, ficticia) values ('C', 'EMP-1', 'Condominio El Roble', 'La Florida · entregado en 2025 (ficticio)', 'pasada', false, true);

-- Personas (ficticias) y su contacto en tabla aparte
insert into public.personas (id, nombre, ficticia) values ('P01', 'Camila Rojas', true);
insert into public.personas_contacto (persona_id, correo, telefono) values ('P01', 'camila.rojas@andes-ficticia.cl', '+56955550100');
insert into public.personas (id, nombre, ficticia) values ('P02', 'Tomás Vera', true);
insert into public.personas_contacto (persona_id, correo, telefono) values ('P02', 'tomas.vera@andes-ficticia.cl', null);
insert into public.personas (id, nombre, ficticia) values ('P03', 'Andrés Soto', true);
insert into public.personas_contacto (persona_id, correo, telefono) values ('P03', null, '+56955550101');
insert into public.personas (id, nombre, ficticia) values ('P04', 'Luis Paredes', true);
insert into public.personas_contacto (persona_id, correo, telefono) values ('P04', null, '+56955550102');
insert into public.personas (id, nombre, ficticia) values ('P05', 'Rosa Díaz', true);
insert into public.personas_contacto (persona_id, correo, telefono) values ('P05', null, '+56955550103');
insert into public.personas (id, nombre, ficticia) values ('P06', 'Pedro Soto', true);
insert into public.personas_contacto (persona_id, correo, telefono) values ('P06', null, '+56955550104');
insert into public.personas (id, nombre, ficticia) values ('P07', 'Jorge Muñoz', true);
insert into public.personas_contacto (persona_id, correo, telefono) values ('P07', null, '+56955550105');
insert into public.personas (id, nombre, ficticia) values ('P08', 'Daniela Pizarro', true);
insert into public.personas_contacto (persona_id, correo, telefono) values ('P08', 'daniela.pizarro@andes-ficticia.cl', '+56955550106');
insert into public.personas (id, nombre, ficticia) values ('P09', 'Martina Leiva', true);
insert into public.personas_contacto (persona_id, correo, telefono) values ('P09', null, '+56955550107');
insert into public.personas (id, nombre, ficticia) values ('P10', 'Hugo Contreras', true);
insert into public.personas_contacto (persona_id, correo, telefono) values ('P10', null, '+56955550108');
insert into public.personas (id, nombre, ficticia) values ('P11', 'Ana Fuentes', true);
insert into public.personas_contacto (persona_id, correo, telefono) values ('P11', null, '+56955550201');
insert into public.personas (id, nombre, ficticia) values ('P12', 'Patricio Lagos', true);
insert into public.personas_contacto (persona_id, correo, telefono) values ('P12', 'patricio.lagos@andes-ficticia.cl', '+56955550202');

-- Membresías: el cargo es por obra (Luis Paredes es capataz en A y bodeguero en B)
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-A01', 'P01', 'A', 'AO', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-A02', 'P02', 'A', 'OT', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-A03', 'P03', 'A', 'JT', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-A04', 'P04', 'A', 'CAP', 'activa', '3.2 Enfierradura', null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-A05', 'P05', 'A', 'MAE', 'activa', '3.2 Enfierradura', null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-A06', 'P06', 'A', 'SUB', 'invitada', '3.1 Moldaje', null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-A07', 'P07', 'A', 'BOD', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-A08', 'P08', 'A', 'PR', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-A09', 'P09', 'A', 'PRA', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-A10', 'P10', 'A', 'CAP', 'revocada', null, '2026-12-10T18:00:00-03:00');
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-C01', 'P01', 'C', 'AO', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-B01', 'P12', 'B', 'AO', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-B02', 'P11', 'B', 'CAP', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-B03', 'P04', 'B', 'BOD', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-H01', 'P01', 'CCHC', 'AO', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-H02', 'P02', 'CCHC', 'OT', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-H03', 'P03', 'CCHC', 'JT', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-H04', 'P04', 'CCHC', 'CAP', 'activa', '3.2 Enfierradura', null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-H05', 'P05', 'CCHC', 'MAE', 'activa', '3.2 Enfierradura', null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-H06', 'P06', 'CCHC', 'SUB', 'invitada', '3.1 Moldaje', null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-H07', 'P07', 'CCHC', 'BOD', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-H08', 'P08', 'CCHC', 'PR', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-H09', 'P09', 'CCHC', 'PRA', 'activa', null, null);
insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values ('M-H10', 'P10', 'CCHC', 'CAP', 'revocada', null, '2026-12-10T18:00:00-03:00');

-- Módulos de cintura. La demo puede correr en la obra CCHC (OBRA_DEMO=CCHC, software/agente): es la misma placa física que se mueve
-- de obra, así que los módulos de la obra A existen también ahí. Por eso la llave de dispositivos es (obra_id, id) (0003_modulo.sql).
insert into public.dispositivos (id, obra_id, tipo, nombre, nivel_autonomia, estado) values ('RAD-2', 'A', 'modulo_cintura', 'Radio 2 · Módulo Alertín', 'sugiere', 'activo');
insert into public.dispositivos (id, obra_id, tipo, nombre, nivel_autonomia, estado) values ('RAD-4', 'A', 'modulo_cintura', 'Radio 4 · Módulo Alertín', 'sugiere', 'activo');
insert into public.dispositivos (id, obra_id, tipo, nombre, nivel_autonomia, estado) values ('RAD-B1', 'B', 'modulo_cintura', 'Radio 1 · Módulo Alertín', 'sugiere', 'activo');
insert into public.dispositivos (id, obra_id, tipo, nombre, nivel_autonomia, estado) values ('RAD-2', 'CCHC', 'modulo_cintura', 'Radio 2 · Módulo Alertín', 'sugiere', 'activo');
insert into public.dispositivos (id, obra_id, tipo, nombre, nivel_autonomia, estado) values ('RAD-4', 'CCHC', 'modulo_cintura', 'Radio 4 · Módulo Alertín', 'sugiere', 'activo');

-- Tarjetas NFC (UID sin separadores). La «desconocida» 04:00:00 no se siembra: no existe en la base a propósito.
insert into public.tarjetas (uid, obra_id, membresia_id, estado) values ('04A17F', 'A', 'M-A01', 'activa');
insert into public.tarjetas (uid, obra_id, membresia_id, estado) values ('04B211', 'A', 'M-A03', 'activa');
insert into public.tarjetas (uid, obra_id, membresia_id, estado) values ('04C35A', 'A', 'M-A04', 'activa');
insert into public.tarjetas (uid, obra_id, membresia_id, estado) values ('04D49C', 'A', 'M-A05', 'activa');
insert into public.tarjetas (uid, obra_id, membresia_id, estado) values ('04F107', 'A', 'M-A07', 'activa');
insert into public.tarjetas (uid, obra_id, membresia_id, estado) values ('04F208', 'A', 'M-A08', 'activa');
insert into public.tarjetas (uid, obra_id, membresia_id, estado) values ('04F309', 'A', 'M-A09', 'activa');
insert into public.tarjetas (uid, obra_id, membresia_id, estado) values ('049901', 'A', 'M-A10', 'revocada');
insert into public.tarjetas (uid, obra_id, membresia_id, estado) values ('04E521', 'B', 'M-B02', 'activa');

-- ───────── Ejemplos «en vivo» (FICTICIOS) para que el monitor no parta vacío ─────────
insert into public.turnos (id, obra_id, tarjeta_uid, membresia_id, dispositivo_id, abierto_en, vence_en) values
  ('00000000-0000-4000-a000-000000000001', 'A', '04C35A', 'M-A04', 'RAD-4', now() - interval '12 minutes', now() + interval '18 minutes'),
  ('00000000-0000-4000-a000-000000000002', 'A', '04A17F', 'M-A01', 'RAD-2', now() - interval '6 minutes',  now() + interval '24 minutes');

-- Eventos del módulo (protocolo v1): solo hechos, UID enmascarado, sin batería (la placa no la mide). El estado va en estado_modulo.
insert into public.eventos_modulo (obra_id, dispositivo_id, tipo, payload, uid, membresia_id, cargo, permitido, ocurrido_en, creado_en) values
  ('A', 'RAD-4', 'hola',    '{"modulo":"RAD-4","version":"0.1.0"}', null, null, null, null, now() - interval '13 minutes', now() - interval '13 minutes'),
  ('A', 'RAD-4', 'tarjeta', '{"modulo":"RAD-4"}', '****5A', 'M-A04', 'CAP', true, now() - interval '12 minutes', now() - interval '12 minutes'),
  ('A', 'RAD-4', 'boton',   '{"modulo":"RAD-4","boton":"consulta","estado":"apretado"}', null, 'M-A04', 'CAP', null, now() - interval '11 minutes', now() - interval '11 minutes'),
  ('A', 'RAD-4', 'audio_fin','{"modulo":"RAD-4","motivo":"soltó","duracion_ms":2400}', null, 'M-A04', 'CAP', null, now() - interval '11 minutes', now() - interval '11 minutes'),
  ('A', 'RAD-2', 'tarjeta', '{"modulo":"RAD-2"}', '****7F', 'M-A01', 'AO', true, now() - interval '6 minutes', now() - interval '6 minutes'),
  ('A', 'RAD-2', 'boton',   '{"modulo":"RAD-2","boton":"consulta","estado":"apretado"}', null, 'M-A01', 'AO', null, now() - interval '5 minutes', now() - interval '5 minutes'),
  ('B', 'RAD-B1','tarjeta', '{"modulo":"RAD-B1"}', '****21', 'M-B02', 'CAP', true, now() - interval '4 minutes', now() - interval '4 minutes');

-- La pizarra: una fila por módulo. «Conectado» se calcula con visto_en (ver desde cuándo llegó la última señal).
insert into public.estado_modulo (obra_id, dispositivo_id, maquina, version, heap, uptime_s, wifi_rssi, bateria_mv, latencia_tarjeta_ms, capturas, fallas, visto_en, ocurrido_en) values
  ('A', 'RAD-2',  'con tarjeta', '0.1.0', 181000, 420, null, null,  640, 1, '{}'::jsonb, now(), now()),
  ('A', 'RAD-4',  'reposo',      '0.1.0', 182500, 840, null, null, 1250, 2,
     jsonb_build_object('enlace', jsonb_build_object('detalle', 'el PC no respondió en 8 s', 'en', now() - interval '9 minutes')), now(), now()),
  ('B', 'RAD-B1', 'reposo',      '0.1.0', 180200, 300, null, null,  720, 0, '{}'::jsonb, now(), now());

insert into public.consultas (id, obra_id, membresia_id, turno_id, canal, boton, texto, respuesta, cargo, tipo_dato, clase, herramienta, permitido, decision, fuente, version_politica, modelo, tokens_entrada, tokens_salida, costo_usd, latencia_ms, creado_en) values
  ('00000000-0000-4000-b000-000000000001', 'A', 'M-A04', '00000000-0000-4000-a000-000000000001', 'radio', 'consulta',
   'Mándame el detalle de la viga del eje B piso 8', 'V-B8 25x60, lámina E-08 rev C. Te la mando al WhatsApp.',
   'CAP', 'planos_vigentes', 'C2', 'bim_lamina', true, 'respondida', 'Lámina E-08 rev C (2-dic) · ficticio', 'v1-2026-12-16', 'ejemplo', 812, 41, 0.0012, 2300, now() - interval '11 minutes'),
  ('00000000-0000-4000-b000-000000000002', 'A', 'M-A04', '00000000-0000-4000-a000-000000000001', 'radio', 'consulta',
   '¿Cuánto cuesta el fierro del piso 8?', 'Eso no lo manejo para tu cargo. Pregúntale a la oficina técnica o el administrador de obra.',
   'CAP', 'costo_directo', 'C4', null, false, 'denegada', 'Matriz v1, fila 2', 'v1-2026-12-16', null, 0, 0, 0, 180, now() - interval '9 minutes'),
  ('00000000-0000-4000-b000-000000000003', 'A', 'M-A01', '00000000-0000-4000-a000-000000000002', 'radio', 'consulta',
   '¿Cuánto cuesta el fierro del piso 8?', 'Te lo mando al WhatsApp.',
   'AO', 'costo_directo', 'C4', 'bim_costo_partida', true, 'solo_whatsapp', 'Presupuesto rev 4, partida 3.2 · ficticio', 'v1-2026-12-16', 'ejemplo', 950, 30, 0.0011, 2100, now() - interval '5 minutes'),
  ('00000000-0000-4000-b000-000000000004', 'B', 'M-B02', null, 'radio', 'consulta',
   '¿Qué lámina tiene la V-B8?', 'Lámina E-08 rev A, cerchas nave 2.',
   'CAP', 'planos_vigentes', 'C2', 'bim_lamina', true, 'respondida', 'Lámina E-08 rev A · obra B · ficticio', 'v1-2026-12-16', 'ejemplo', 700, 20, 0.0008, 1900, now() - interval '4 minutes');

insert into public.alertas_canal (id, obra_id, canal, transcripcion, gravedad, lugar, estado, creado_en) values
  ('00000000-0000-4000-c000-000000000001', 'A', 'Canal 2 · terreno', 'están fumando en la zona de acopio', 'alta', 'Zona de acopio', 'abierta', now() - interval '3 minutes');

insert into public.acciones (obra_id, tipo, estado, consulta_id, alerta_id, destino_membresia_id, destino, resumen, fuente, creado_en) values
  ('A', 'whatsapp', 'enviada', '00000000-0000-4000-b000-000000000001', null, 'M-A04', 'capataz (quien preguntó)', 'Lámina E-08 rev C con el detalle de la V-B8', 'Lámina E-08 rev C · ficticio', now() - interval '10 minutes'),
  ('A', 'whatsapp', 'enviada', '00000000-0000-4000-b000-000000000003', null, 'M-A01', 'administrador de obra', 'Costo partida 3.2 piso 8 (monto solo por WhatsApp)', 'Presupuesto rev 4 · ficticio', now() - interval '5 minutes'),
  ('A', 'borrador_correo', 'borrador_listo', null, null, 'M-A02', 'proveedor de hormigón (borrador para oficina técnica)', 'El camión de las 11:00 se atrasó: correo listo para revisar y enviar', 'Programa de hormigonado 17-dic · ficticio', now() - interval '4 minutes'),
  ('A', 'llamada', 'contestada', null, '00000000-0000-4000-c000-000000000001', 'M-A01', 'administrador de obra', 'Llamada: reportan fumando en la zona de acopio', 'Oyente de canal, Canal 2', now() - interval '3 minutes');

insert into public.propuestas (obra_id, tipo, creada_por, texto, fuente, aprueba_cargo, estado, creado_en) values
  ('A', 'avance', 'M-A04', 'Moldaje piso 8 eje D al 100 %', 'Reporte por radio (1 fuente) · ficticio', 'JT', 'propuesta', now() - interval '8 minutes'),
  ('A', 'conocimiento', 'M-A05', 'Los separadores de 25 mm están en la bodega B3, caja azul de la repisa de abajo', 'Lo enseñó Rosa Díaz (maestra) · ficticio', 'JT', 'propuesta', now() - interval '7 minutes'),
  ('A', 'compra', 'M-A03', 'Pedir 1 t de fierro Ø22 para la V-B8 (stock en 0)', 'Bodega, conteo manual 11-dic · ficticio', 'AO', 'propuesta', now() - interval '2 minutes');

commit;
