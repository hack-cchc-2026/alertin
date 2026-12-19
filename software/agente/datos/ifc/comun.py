"""Piezas comunes de los generadores IFC del Equipo Alertín (Hack CChC 2026).

Todo lo que sale de aquí es un modelo FICTICIO o APROXIMADO, hecho a mano con la API de IfcOpenShell.
Reglas de este módulo:
- IFC4 (ADD2 TC1), metros, m², m³.
- GlobalId deterministas (uuid5 sobre el nombre del elemento): regenerar da los mismos GUID y el mismo SHA-256.
- IfcOwnerHistory sin datos personales: organización «Equipo Alertín», persona = rol «Modelador».
- Geometría simple: prismas extruidos (IfcExtrudedAreaSolid) con estilo de superficie por material,
  que es lo que lee bien un visor web-ifc.
"""
from __future__ import annotations

import uuid

import ifcopenshell
import ifcopenshell.api as api
import ifcopenshell.api.aggregate
import ifcopenshell.api.classification
import ifcopenshell.api.context
import ifcopenshell.api.document
import ifcopenshell.api.feature
import ifcopenshell.api.geometry
import ifcopenshell.api.grid
import ifcopenshell.api.material
import ifcopenshell.api.pset
import ifcopenshell.api.root
import ifcopenshell.api.spatial
import ifcopenshell.api.style
import ifcopenshell.api.unit
import ifcopenshell.guid
import ifcopenshell.util.element
import ifc5d.qto

# 12-dic-2026 00:00 Chile continental (UTC-3): fijo para que el archivo sea reproducible byte a byte.
TIMESTAMP = 1797044400
ROTULO = "APROXIMADO · FICTICIO · SIN PLANOS OFICIALES"
NS = uuid.UUID("6f1c3c2e-9a51-4b8e-8f0a-a1e47a1e2026")  # espacio de nombres propio del equipo
CLASIFICACION = "Alertín Itemizado Demo 2026"

COLORES = {  # material → (R, G, B, transparencia)
    "H40 hormigón armado (aprox.)": (0.62, 0.61, 0.58, 0.0),
    "H30 hormigón armado": (0.74, 0.73, 0.70, 0.0),
    "H25 hormigón armado": (0.84, 0.82, 0.78, 0.0),
    "Tabique de yeso-cartón sobre perfiles (aprox.)": (0.93, 0.92, 0.89, 0.0),
    "Puerta de madera": (0.67, 0.52, 0.35, 0.0),
    "Aluminio y vidrio": (0.62, 0.75, 0.84, 0.55),
    "Acero (cabina de ascensor)": (0.55, 0.58, 0.62, 0.0),
    "Espacio": (0.50, 0.72, 0.85, 0.85),
}


def guid(clave: str) -> str:
    return ifcopenshell.guid.compress(uuid.uuid5(NS, clave).hex)


class Modelo:
    """Envoltorio mínimo: archivo, contexto, materiales, estilos y helpers de geometría."""

    def __init__(self, nombre_modelo: str, nombre_proyecto: str, descripcion: str):
        self.nombre_modelo = nombre_modelo
        f = self.f = ifcopenshell.file(schema="IFC4")
        hdr = f.header
        hdr.file_description.description = (
            "ViewDefinition [ReferenceView_V1.2]",
            f"Comment [{ROTULO}. {descripcion}]",
        )
        hdr.file_name.name = f"{nombre_modelo}.ifc"
        hdr.file_name.time_stamp = "2026-12-12T00:00:00-03:00"
        hdr.file_name.author = ("Equipo Alertín",)
        hdr.file_name.organization = ("Equipo Alertín",)
        hdr.file_name.preprocessor_version = f"IfcOpenShell {ifcopenshell.version}"
        hdr.file_name.originating_system = "Generador IFC del Equipo Alertín"
        hdr.file_name.authorization = "Sin autorización: modelo ficticio de demostración"

        self.proyecto = api.root.create_entity(f, ifc_class="IfcProject", name=nombre_proyecto)
        self.proyecto.Description = f"{ROTULO}. {descripcion}"
        self.proyecto.LongName = nombre_proyecto
        self.proyecto.Phase = "Demostración (ficticio)"
        api.unit.assign_unit(f, length={"is_metric": True, "raw": "METERS"})  # m, m², m³
        modelo = api.context.add_context(f, context_type="Model")
        self.body = api.context.add_context(
            f, context_type="Model", context_identifier="Body", target_view="MODEL_VIEW", parent=modelo
        )
        self.footprint = api.context.add_context(
            f, context_type="Plan", context_identifier="FootPrint", target_view="PLAN_VIEW",
            parent=api.context.add_context(f, context_type="Plan"),
        )
        self._materiales: dict[str, ifcopenshell.entity_instance] = {}
        self._estilos: dict[str, ifcopenshell.entity_instance] = {}
        self._refs: dict[str, ifcopenshell.entity_instance] = {}
        self._docs: dict[str, ifcopenshell.entity_instance] = {}
        self.clasif = api.classification.add_classification(f, classification=CLASIFICACION)
        self.clasif.Source = "Equipo Alertín"
        self.clasif.Edition = "2026-12"
        self.clasif.Description = "Itemizado propio de demostración (ficticio); no es un estándar."
        self.elementos: list[ifcopenshell.entity_instance] = []

    # ── estructura espacial ──────────────────────────────────────
    def placement(self, rel_to, x=0.0, y=0.0, z=0.0, rot90=False):
        """rot90: el eje X local apunta a +Y global (muros paralelos a Y, para que ifc5d mida bien su largo)."""
        f = self.f
        ref = f.createIfcDirection((0.0, 1.0, 0.0)) if rot90 else None
        eje = f.createIfcDirection((0.0, 0.0, 1.0)) if rot90 else None
        a = f.createIfcAxis2Placement3D(f.createIfcCartesianPoint((float(x), float(y), float(z))), eje, ref)
        return f.createIfcLocalPlacement(rel_to, a)

    def sitio_y_edificio(self, nombre_sitio, nombre_edificio, descripcion_edificio, direccion=None):
        f = self.f
        self.sitio = api.root.create_entity(f, ifc_class="IfcSite", name=nombre_sitio)
        self.sitio.ObjectPlacement = self.placement(None)
        self.edificio = api.root.create_entity(f, ifc_class="IfcBuilding", name=nombre_edificio)
        self.edificio.Description = descripcion_edificio
        self.edificio.ObjectPlacement = self.placement(self.sitio.ObjectPlacement)
        if direccion:
            self.edificio.BuildingAddress = f.createIfcPostalAddress(
                "SITE", None, None, None, direccion.get("lineas"), None,
                direccion.get("ciudad"), direccion.get("region"), None, direccion.get("pais"),
            )
        api.aggregate.assign_object(f, products=[self.sitio], relating_object=self.proyecto)
        api.aggregate.assign_object(f, products=[self.edificio], relating_object=self.sitio)

    def piso(self, nombre, elevacion, descripcion=None):
        st = api.root.create_entity(self.f, ifc_class="IfcBuildingStorey", name=nombre)
        st.Elevation = float(elevacion)
        st.Description = descripcion
        st.ObjectPlacement = self.placement(self.edificio.ObjectPlacement, 0, 0, elevacion)
        api.aggregate.assign_object(self.f, products=[st], relating_object=self.edificio)
        return st

    # ── materiales, estilos, clasificación ───────────────────────
    def estilo(self, material_nombre):
        if material_nombre not in self._estilos:
            r, g, b, t = COLORES[material_nombre]
            f = self.f
            rgb = f.createIfcColourRgb(None, r, g, b)
            rend = f.createIfcSurfaceStyleRendering(rgb, t, None, None, None, None, None, None, "NOTDEFINED")
            self._estilos[material_nombre] = f.createIfcSurfaceStyle(material_nombre, "BOTH", [rend])
        return self._estilos[material_nombre]

    def material(self, nombre, categoria):
        if nombre not in self._materiales:
            m = api.material.add_material(self.f, name=nombre, category=categoria)
            api.style.assign_material_style(self.f, material=m, style=self.estilo(nombre), context=self.body)
            self._materiales[nombre] = m
        return self._materiales[nombre]

    def clasificar(self, productos, codigo, nombre):
        if codigo not in self._refs:
            ref = api.classification.add_reference(
                self.f, products=productos, identification=codigo, name=nombre, classification=self.clasif
            )
            self._refs[codigo] = ref
        else:
            api.classification.add_reference(self.f, products=productos, reference=self._refs[codigo])

    # ── geometría ────────────────────────────────────────────────
    def prisma(self, dx, dy, dz, ox=0.0, oy=0.0, oz=0.0, material_nombre=None):
        """Prisma rectangular de dx × dy × dz con esquina mínima en (ox, oy, oz) del sistema local."""
        f = self.f
        pos2 = f.createIfcAxis2Placement2D(f.createIfcCartesianPoint((ox + dx / 2.0, oy + dy / 2.0)), None)
        prof = f.createIfcRectangleProfileDef("AREA", None, pos2, float(dx), float(dy))
        pos3 = f.createIfcAxis2Placement3D(f.createIfcCartesianPoint((0.0, 0.0, float(oz))), None, None)
        solido = f.createIfcExtrudedAreaSolid(prof, pos3, f.createIfcDirection((0.0, 0.0, 1.0)), float(dz))
        if material_nombre:
            f.createIfcStyledItem(solido, [self.estilo(material_nombre)], None)
        return solido

    def cuerpo(self, producto, solidos):
        rep = self.f.createIfcShapeRepresentation(self.body, "Body", "SweptSolid", solidos)
        api.geometry.assign_representation(self.f, product=producto, representation=rep)

    # ── elementos ────────────────────────────────────────────────
    def elemento(self, clase, nombre, piso, x, y, z, dx, dy, dz, material_nombre=None, material_cat=None,
                 predefinido=None, tag=None, descripcion=None, solidos=None, contener=True, rot90=False):
        """Crea un elemento prismático colocado en (x, y, z) relativo al piso."""
        f = self.f
        el = api.root.create_entity(f, ifc_class=clase, name=nombre, predefined_type=predefinido)
        el.GlobalId = guid(f"{self.nombre_modelo}/{clase}/{nombre}")
        if tag is not None and hasattr(el, "Tag"):
            el.Tag = tag
        if descripcion:
            el.Description = descripcion
        el.ObjectPlacement = self.placement(piso.ObjectPlacement, x, y, z, rot90)
        if solidos is None:
            solidos = [self.prisma(dx, dy, dz, material_nombre=material_nombre or "Espacio")]
        self.cuerpo(el, solidos)
        if contener:
            if clase == "IfcSpace":
                api.aggregate.assign_object(f, products=[el], relating_object=piso)
            else:
                api.spatial.assign_container(f, products=[el], relating_structure=piso)
        if material_nombre and material_cat and clase not in ("IfcSpace", "IfcOpeningElement"):
            api.material.assign_material(f, products=[el], material=self.material(material_nombre, material_cat))
        if clase not in ("IfcOpeningElement",):
            self.elementos.append(el)
        return el

    def vano(self, anfitrion, piso, nombre, x, y, z, dx, dy, dz, rot90=False):
        """IfcOpeningElement que resta un prisma al anfitrión (muro o losa)."""
        op = self.elemento("IfcOpeningElement", nombre, piso, x, y, z, dx, dy, dz, predefinido="OPENING",
                           contener=False, rot90=rot90)
        api.feature.add_feature(self.f, feature=op, element=anfitrion)
        return op

    def relleno(self, vano, elemento):
        api.feature.add_filling(self.f, opening=vano, element=elemento)

    def pset(self, producto, nombre, props: dict):
        ps = api.pset.add_pset(self.f, product=producto, name=nombre)
        api.pset.edit_pset(self.f, pset=ps, properties=props)
        return ps

    def documento(self, productos, identificacion, nombre, descripcion, revision="B"):
        """Lámina como IfcDocumentInformation + IfcDocumentReference asociada a los productos."""
        f = self.f
        if identificacion not in self._docs:
            info = api.document.add_information(f)
            api.document.edit_information(f, information=info, attributes={
                "Identification": identificacion, "Name": nombre, "Description": descripcion,
                "Revision": revision, "Purpose": "Para construcción (ficticio)", "Scope": "Estructura",
            })
            ref = api.document.add_reference(f, information=info)
            api.document.edit_reference(f, reference=ref, attributes={
                "Identification": identificacion, "Name": nombre,
            })
            self._docs[identificacion] = ref
        api.document.assign_document(f, products=productos, document=self._docs[identificacion])

    # ── grilla ───────────────────────────────────────────────────
    def grilla(self, piso, nombre, ejes_letra: dict, ejes_numero: dict, extension=2.0):
        """IfcGrid: UAxes = ejes letra (paralelos a Y, ubicados en X), VAxes = ejes número (paralelos a X)."""
        import numpy as np

        f = self.f
        g = api.root.create_entity(f, ifc_class="IfcGrid", name=nombre)
        g.GlobalId = guid(f"{self.nombre_modelo}/IfcGrid/{nombre}")
        g.ObjectPlacement = self.placement(piso.ObjectPlacement)
        api.spatial.assign_container(f, products=[g], relating_structure=piso)
        y0 = min(ejes_numero.values()) - extension
        y1 = max(ejes_numero.values()) + extension
        x0 = min(ejes_letra.values()) - extension
        x1 = max(ejes_letra.values()) + extension
        for tag, x in ejes_letra.items():
            ax = api.grid.create_grid_axis(f, axis_tag=tag, uvw_axes="UAxes", grid=g)
            api.grid.create_axis_curve(f, p1=np.array((x, y0, 0.0)), p2=np.array((x, y1, 0.0)), grid_axis=ax)
        for tag, y in ejes_numero.items():
            ax = api.grid.create_grid_axis(f, axis_tag=tag, uvw_axes="VAxes", grid=g)
            api.grid.create_axis_curve(f, p1=np.array((x0, y, 0.0)), p2=np.array((x1, y, 0.0)), grid_axis=ax)
        return g

    # ── cierre ───────────────────────────────────────────────────
    def cantidades(self):
        """Qto_*BaseQuantities calculados sobre la geometría con ifc5d (reglas IFC4QtoBaseQuantities)."""
        reglas = ifc5d.qto.rules["IFC4QtoBaseQuantities"]
        resultados = ifc5d.qto.quantify(self.f, frozenset(self.elementos), reglas)
        # orden fijo (ifc5d itera un set): así el archivo sale igual byte a byte en cada corrida
        ordenados = {e: dict(sorted(q.items())) for e, q in sorted(resultados.items(), key=lambda kv: kv[0].id())}
        ifc5d.qto.edit_qtos(self.f, ordenados)
        return resultados

    def propietario_y_guids(self):
        """IfcOwnerHistory sin datos personales y GlobalId deterministas para todo IfcRoot restante."""
        f = self.f
        org = f.createIfcOrganization(None, "Equipo Alertín", "Equipo del Hack CChC 2026. Sin datos personales.",
                                      None, None)
        rol = f.createIfcActorRole("USERDEFINED", "Modelador", "Rol genérico; no identifica a una persona")
        persona = f.createIfcPerson(None, None, "Modelador", None, None, None, [rol], None)
        pyo = f.createIfcPersonAndOrganization(persona, org, [rol])
        app = f.createIfcApplication(org, ifcopenshell.version, "Generador IFC del Equipo Alertín (IfcOpenShell)",
                                     "alertin-ifc-gen")
        oh = f.createIfcOwnerHistory(pyo, app, "READWRITE", "ADDED", TIMESTAMP, pyo, app, TIMESTAMP)
        vistos = set()
        for e in sorted(f.by_type("IfcRoot"), key=lambda e: e.id()):
            e.OwnerHistory = oh
            g = e.GlobalId
            if g in vistos or not g.startswith(tuple("0123")) or not self._es_det(e):
                e.GlobalId = guid(f"{self.nombre_modelo}/{e.is_a()}/#{e.id()}")
            vistos.add(e.GlobalId)

    def _es_det(self, e):
        nombre = getattr(e, "Name", None)
        return nombre is not None and e.GlobalId == guid(f"{self.nombre_modelo}/{e.is_a()}/{nombre}")

    def guardar(self, ruta):
        self.f.write(ruta)
