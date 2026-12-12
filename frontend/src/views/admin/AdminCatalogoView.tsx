import { Pencil, Plus, Power, Search, Settings2, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  NavPillGroup,
  Select,
  type DataTableColumn,
} from '@/components/ui';
import { formatArs } from '@/lib/scheduleUtils';
import type {
  ConsultorioResponseDTO,
  EquipamientoResponseDTO,
  EspecialidadResponseDTO,
  ImpactoRecursoTurnosDTO,
  ProfesionalResponseDTO,
  SedeResponseDTO,
  ServicioResponseDTO,
  TipoRecursoCatalogo,
} from '@/types/api';

type CatalogoTab =
  | 'sedes'
  | 'consultorios'
  | 'equipamientos'
  | 'especialidades'
  | 'servicios'
  | 'profesionales';

type EstadoCatalogoFilter = 'todos' | 'activo' | 'inactivo';

interface DeactivateTarget {
  tipo: CatalogoTab;
  tipoRecurso: TipoRecursoCatalogo;
  id: number;
  label: string;
  esMantenimiento: boolean;
}

interface DeleteTarget {
  tipo: CatalogoTab;
  tipoRecurso: TipoRecursoCatalogo;
  id: number;
  label: string;
  detalleCascada: string;
}

export function AdminCatalogoView() {
  const [tab, setTab] = useState<CatalogoTab>('sedes');
  const [searchQuery, setSearchQuery] = useState('');
  const [sedeFilter, setSedeFilter] = useState('');
  const [especialidadFilter, setEspecialidadFilter] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<EstadoCatalogoFilter>('todos');
  const [sedes, setSedes] = useState<SedeResponseDTO[]>([]);
  const [consultorios, setConsultorios] = useState<ConsultorioResponseDTO[]>([]);
  const [equipamientos, setEquipamientos] = useState<EquipamientoResponseDTO[]>([]);
  const [especialidades, setEspecialidades] = useState<EspecialidadResponseDTO[]>([]);
  const [servicios, setServicios] = useState<ServicioResponseDTO[]>([]);
  const [profesionales, setProfesionales] = useState<ProfesionalResponseDTO[]>([]);

  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal unificado de creación / edición
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // Modal confirmación baja lógica orquestada (Fase 1)
  const [deactivateTarget, setDeactivateTarget] = useState<DeactivateTarget | null>(null);
  const [deactivateReprogramar, setDeactivateReprogramar] = useState(true);
  const [deactivateMotivo, setDeactivateMotivo] = useState('');
  const [deactivating, setDeactivating] = useState(false);

  // Modal confirmación baja física segura (Fase 2)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Impacto en turnos (ms-reservas)
  const [impacto, setImpacto] = useState<ImpactoRecursoTurnosDTO | null>(null);
  const [loadingImpacto, setLoadingImpacto] = useState(false);
  const [impactoError, setImpactoError] = useState<string | null>(null);

  // Sede form
  const [sedeNombre, setSedeNombre] = useState('');
  const [sedeDireccion, setSedeDireccion] = useState('');
  const [sedeTelefono, setSedeTelefono] = useState('');

  // Consultorio form
  const [consSedeId, setConsSedeId] = useState('');
  const [consCodigo, setConsCodigo] = useState('');

  // Equipamiento form
  const [eqSedeId, setEqSedeId] = useState('');
  const [eqNombre, setEqNombre] = useState('');
  const [eqCodigo, setEqCodigo] = useState('');

  // Especialidad form
  const [espNombre, setEspNombre] = useState('');
  const [espDesc, setEspDesc] = useState('');

  // Servicio form
  const [servEspId, setServEspId] = useState('');
  const [servNombre, setServNombre] = useState('');
  const [servDesc, setServDesc] = useState('');
  const [servDuracion, setServDuracion] = useState('30');
  const [servCosto, setServCosto] = useState('15000');
  const [servEqIds, setServEqIds] = useState<number[]>([]);

  // Profesional form
  const [profUsername, setProfUsername] = useState('');
  const [profPassword, setProfPassword] = useState('');
  const [profEspId, setProfEspId] = useState('');
  const [profConsIds, setProfConsIds] = useState<number[]>([]);
  const [profMatricula, setProfMatricula] = useState('');
  const [profNombre, setProfNombre] = useState('');
  const [profApellido, setProfApellido] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profTelefono, setProfTelefono] = useState('');
  const [profServIds, setProfServIds] = useState<number[]>([]);

  // Modal editar servicios habilitados de un profesional
  const [editProf, setEditProf] = useState<ProfesionalResponseDTO | null>(null);
  const [editProfServicios, setEditProfServicios] = useState<number[]>([]);

  const cargarTodo = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [sedesD, consD, eqD, espD, servD, profD] = await Promise.all([
        catalogoApi.listarSedes(),
        catalogoApi.listarConsultorios(),
        catalogoApi.listarEquipamientos(),
        catalogoApi.listarEspecialidades(),
        catalogoApi.listarServicios(),
        catalogoApi.listarProfesionales(),
      ]);
      setSedes(sedesD);
      setConsultorios(consD);
      setEquipamientos(eqD);
      setEspecialidades(espD);
      setServicios(servD);
      setProfesionales(profD);

      if (sedesD[0]) {
        setConsSedeId((prev) => prev || String(sedesD[0].id));
        setEqSedeId((prev) => prev || String(sedesD[0].id));
      }
      if (espD[0]) {
        setServEspId((prev) => prev || String(espD[0].id));
        setProfEspId((prev) => prev || String(espD[0].id));
      }
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargarTodo();
  }, [cargarTodo]);

  useEffect(() => {
    const activeTarget = deactivateTarget ?? deleteTarget;
    if (!activeTarget) {
      setImpacto(null);
      setImpactoError(null);
      setLoadingImpacto(false);
      return;
    }

    let cancelled = false;
    setLoadingImpacto(true);
    setImpacto(null);
    setImpactoError(null);

    reservasApi
      .consultarImpactoRecurso(activeTarget.tipoRecurso, activeTarget.id)
      .then((res) => {
        if (!cancelled) {
          setImpacto(res);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setImpactoError(formatApiError(err).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingImpacto(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [deactivateTarget, deleteTarget]);

  const servMap = useMemo(() => new Map(servicios.map((s) => [s.id, s])), [servicios]);

  const handleTabChange = (nextTab: CatalogoTab) => {
    setTab(nextTab);
    setSearchQuery('');
    setSedeFilter('');
    setEspecialidadFilter('');
    setEstadoFilter('todos');
    setErrorBanner(null);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSedeFilter('');
    setEspecialidadFilter('');
    setEstadoFilter('todos');
  };

  const hasActiveFilters = Boolean(
    searchQuery.trim() || sedeFilter || especialidadFilter || estadoFilter !== 'todos',
  );

  const openCreateModal = () => {
    setErrorBanner(null);
    setSuccessMsg(null);
    setEditingId(null);

    if (tab === 'sedes') {
      setSedeNombre('');
      setSedeDireccion('');
      setSedeTelefono('');
    } else if (tab === 'consultorios') {
      setConsSedeId(sedes[0] ? String(sedes[0].id) : '');
      setConsCodigo('');
    } else if (tab === 'equipamientos') {
      setEqSedeId(sedes[0] ? String(sedes[0].id) : '');
      setEqNombre('');
      setEqCodigo('');
    } else if (tab === 'especialidades') {
      setEspNombre('');
      setEspDesc('');
    } else if (tab === 'servicios') {
      setServEspId(especialidades[0] ? String(especialidades[0].id) : '');
      setServNombre('');
      setServDesc('');
      setServDuracion('30');
      setServCosto('15000');
      setServEqIds([]);
    } else if (tab === 'profesionales') {
      setProfUsername('');
      setProfPassword('');
      setProfEspId(especialidades[0] ? String(especialidades[0].id) : '');
      setProfConsIds([]);
      setProfMatricula('');
      setProfNombre('');
      setProfApellido('');
      setProfEmail('');
      setProfTelefono('');
      setProfServIds([]);
    }
    setFormOpen(true);
  };

  const openEditSede = (s: SedeResponseDTO) => {
    setErrorBanner(null);
    setSuccessMsg(null);
    setEditingId(s.id);
    setSedeNombre(s.nombre);
    setSedeDireccion(s.direccion);
    setSedeTelefono(s.telefono ?? '');
    setFormOpen(true);
  };

  const openEditConsultorio = (c: ConsultorioResponseDTO) => {
    setErrorBanner(null);
    setSuccessMsg(null);
    setEditingId(c.id);
    setConsSedeId(String(c.sedeId));
    setConsCodigo(c.codigoNombre);
    setFormOpen(true);
  };

  const openEditEquipamiento = (eq: EquipamientoResponseDTO) => {
    setErrorBanner(null);
    setSuccessMsg(null);
    setEditingId(eq.id);
    setEqSedeId(String(eq.sedeId));
    setEqNombre(eq.nombre);
    setEqCodigo(eq.codigoInventario);
    setFormOpen(true);
  };

  const openEditEspecialidad = (esp: EspecialidadResponseDTO) => {
    setErrorBanner(null);
    setSuccessMsg(null);
    setEditingId(esp.id);
    setEspNombre(esp.nombre);
    setEspDesc(esp.descripcion ?? '');
    setFormOpen(true);
  };

  const openEditServicio = (s: ServicioResponseDTO) => {
    setErrorBanner(null);
    setSuccessMsg(null);
    setEditingId(s.id);
    setServEspId(String(s.especialidadId));
    setServNombre(s.nombre);
    setServDesc(s.descripcion ?? '');
    setServDuracion(String(s.duracionMinutos));
    setServCosto(String(s.costo));
    setServEqIds(s.equipamientosRequeridos.map((e) => e.id));
    setFormOpen(true);
  };

  const openEditProfesional = (p: ProfesionalResponseDTO) => {
    setErrorBanner(null);
    setSuccessMsg(null);
    setEditingId(p.id);
    setProfEspId(String(p.especialidadId));
    setProfConsIds((p.consultorios ?? []).map((c) => c.id));
    setProfMatricula(p.matricula);
    setProfNombre(p.nombre);
    setProfApellido(p.apellido);
    setProfEmail(p.email);
    setProfTelefono(p.telefonoWhatsapp ?? '');
    setProfServIds(p.serviciosHabilitadosIds);
    setFormOpen(true);
  };

  const filteredSedes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sedes.filter((s) => {
      if (estadoFilter === 'activo' && !s.activa) return false;
      if (estadoFilter === 'inactivo' && s.activa) return false;
      if (q) {
        const match =
          s.nombre.toLowerCase().includes(q) ||
          s.direccion.toLowerCase().includes(q) ||
          (s.telefono?.toLowerCase().includes(q) ?? false);
        if (!match) return false;
      }
      return true;
    });
  }, [sedes, searchQuery, estadoFilter]);

  const filteredConsultorios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return consultorios.filter((c) => {
      if (sedeFilter && String(c.sedeId) !== sedeFilter) return false;
      if (estadoFilter === 'activo' && !c.operativo) return false;
      if (estadoFilter === 'inactivo' && c.operativo) return false;
      if (q) {
        const match =
          c.codigoNombre.toLowerCase().includes(q) || c.sedeNombre.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [consultorios, searchQuery, sedeFilter, estadoFilter]);

  const filteredEquipamientos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return equipamientos.filter((eq) => {
      if (sedeFilter && String(eq.sedeId) !== sedeFilter) return false;
      if (estadoFilter === 'activo' && !eq.operativo) return false;
      if (estadoFilter === 'inactivo' && eq.operativo) return false;
      if (q) {
        const match =
          eq.nombre.toLowerCase().includes(q) ||
          eq.codigoInventario.toLowerCase().includes(q) ||
          eq.sedeNombre.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [equipamientos, searchQuery, sedeFilter, estadoFilter]);

  const filteredEspecialidades = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return especialidades.filter((esp) => {
      if (estadoFilter === 'activo' && !esp.activa) return false;
      if (estadoFilter === 'inactivo' && esp.activa) return false;
      if (q) {
        const match =
          esp.nombre.toLowerCase().includes(q) ||
          (esp.descripcion?.toLowerCase().includes(q) ?? false);
        if (!match) return false;
      }
      return true;
    });
  }, [especialidades, searchQuery, estadoFilter]);

  const filteredServicios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return servicios.filter((s) => {
      if (especialidadFilter && String(s.especialidadId) !== especialidadFilter) return false;
      if (estadoFilter === 'activo' && !s.activo) return false;
      if (estadoFilter === 'inactivo' && s.activo) return false;
      if (q) {
        const eqNames = s.equipamientosRequeridos.map((e) => e.nombre.toLowerCase()).join(' ');
        const match =
          s.nombre.toLowerCase().includes(q) ||
          s.especialidadNombre.toLowerCase().includes(q) ||
          (s.descripcion?.toLowerCase().includes(q) ?? false) ||
          eqNames.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [servicios, searchQuery, especialidadFilter, estadoFilter]);

  const filteredProfesionales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profesionales.filter((p) => {
      if (sedeFilter && !(p.consultorios ?? []).some((c) => String(c.sedeId) === sedeFilter)) {
        return false;
      }
      if (especialidadFilter && String(p.especialidadId) !== especialidadFilter) return false;
      if (estadoFilter === 'activo' && !p.activo) return false;
      if (estadoFilter === 'inactivo' && p.activo) return false;
      if (q) {
        const full = `${p.nombre} ${p.apellido}`.toLowerCase();
        const consMatch = (p.consultorios ?? []).some(
          (c) =>
            c.sedeNombre.toLowerCase().includes(q) ||
            c.codigoNombre.toLowerCase().includes(q),
        );
        const domMatch = p.atiendeDomicilio && 'domicilio'.includes(q);
        const match =
          full.includes(q) ||
          p.matricula.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          consMatch ||
          domMatch ||
          p.especialidadNombre.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [profesionales, searchQuery, sedeFilter, especialidadFilter, estadoFilter]);

  const runToggle = async (key: string, action: () => Promise<string>) => {
    setTogglingId(key);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const msg = await action();
      setSuccessMsg(msg);
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setTogglingId(null);
    }
  };

  const openDeactivateModal = (target: DeactivateTarget) => {
    setErrorBanner(null);
    setSuccessMsg(null);
    setDeactivateReprogramar(true);
    setDeactivateMotivo('');
    setDeactivateTarget(target);
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const target = deactivateTarget;
      const res = await reservasApi.actualizarEstadoRecursoOrquestado(
        target.tipoRecurso,
        target.id,
        {
          activo: false,
          reprogramarTurnosFuturos: deactivateReprogramar,
          motivo: deactivateMotivo.trim() || undefined,
        },
      );
      setDeactivateTarget(null);
      await cargarTodo();
      if (res.reprogramacionAplicada && res.cantidadTurnosAfectados > 0) {
        setSuccessMsg(
          `${target.label} dado de baja lógica. ${res.cantidadTurnosAfectados} turno(s) futuro(s) pasaron a PENDIENTE_REPROGRAMACION y se notificó a los pacientes.`,
        );
      } else {
        setSuccessMsg(
          `${target.label} marcado como ${target.esMantenimiento ? 'en mantenimiento' : 'inactivo (baja lógica)'}.`,
        );
      }
    } catch (err) {
      setDeactivateTarget(null);
      setErrorBanner(formatApiError(err));
    } finally {
      setDeactivating(false);
    }
  };

  const toggleEstadoSede = (s: SedeResponseDTO) => {
    if (s.activa) {
      openDeactivateModal({
        tipo: 'sedes',
        tipoRecurso: 'SEDE',
        id: s.id,
        label: `Sede "${s.nombre}"`,
        esMantenimiento: false,
      });
      return;
    }
    void runToggle(`sede-${s.id}`, async () => {
      await reservasApi.actualizarEstadoRecursoOrquestado('SEDE', s.id, { activo: true });
      setSedes((prev) => prev.map((x) => (x.id === s.id ? { ...x, activa: true } : x)));
      return `Sede ${s.nombre} marcada como Activa.`;
    });
  };

  const toggleOperativoConsultorio = (c: ConsultorioResponseDTO) => {
    if (c.operativo) {
      openDeactivateModal({
        tipo: 'consultorios',
        tipoRecurso: 'CONSULTORIO',
        id: c.id,
        label: `Consultorio "${c.codigoNombre}"`,
        esMantenimiento: true,
      });
      return;
    }
    void runToggle(`cons-${c.id}`, async () => {
      await reservasApi.actualizarEstadoRecursoOrquestado('CONSULTORIO', c.id, { activo: true });
      setConsultorios((prev) => prev.map((x) => (x.id === c.id ? { ...x, operativo: true } : x)));
      return `Consultorio ${c.codigoNombre} marcado como Operativo.`;
    });
  };

  const toggleOperativoEquipamiento = (eq: EquipamientoResponseDTO) => {
    if (eq.operativo) {
      openDeactivateModal({
        tipo: 'equipamientos',
        tipoRecurso: 'EQUIPAMIENTO',
        id: eq.id,
        label: `Equipamiento "${eq.nombre}"`,
        esMantenimiento: true,
      });
      return;
    }
    void runToggle(`eq-${eq.id}`, async () => {
      await reservasApi.actualizarEstadoRecursoOrquestado('EQUIPAMIENTO', eq.id, { activo: true });
      setEquipamientos((prev) => prev.map((x) => (x.id === eq.id ? { ...x, operativo: true } : x)));
      return `Equipamiento ${eq.nombre} marcado como Operativo.`;
    });
  };

  const toggleEstadoEspecialidad = (esp: EspecialidadResponseDTO) => {
    if (esp.activa) {
      openDeactivateModal({
        tipo: 'especialidades',
        tipoRecurso: 'ESPECIALIDAD',
        id: esp.id,
        label: `Especialidad "${esp.nombre}"`,
        esMantenimiento: false,
      });
      return;
    }
    void runToggle(`esp-${esp.id}`, async () => {
      await reservasApi.actualizarEstadoRecursoOrquestado('ESPECIALIDAD', esp.id, { activo: true });
      setEspecialidades((prev) => prev.map((x) => (x.id === esp.id ? { ...x, activa: true } : x)));
      return `Especialidad ${esp.nombre} marcada como Activa.`;
    });
  };

  const toggleEstadoServicio = (srv: ServicioResponseDTO) => {
    if (srv.activo) {
      openDeactivateModal({
        tipo: 'servicios',
        tipoRecurso: 'SERVICIO',
        id: srv.id,
        label: `Servicio "${srv.nombre}"`,
        esMantenimiento: false,
      });
      return;
    }
    void runToggle(`srv-${srv.id}`, async () => {
      await reservasApi.actualizarEstadoRecursoOrquestado('SERVICIO', srv.id, { activo: true });
      setServicios((prev) => prev.map((x) => (x.id === srv.id ? { ...x, activo: true } : x)));
      return `Servicio ${srv.nombre} marcado como Activo.`;
    });
  };

  const toggleEstadoProfesional = (p: ProfesionalResponseDTO) => {
    if (p.activo) {
      openDeactivateModal({
        tipo: 'profesionales',
        tipoRecurso: 'PROFESIONAL',
        id: p.id,
        label: `Profesional "${p.nombre} ${p.apellido}"`,
        esMantenimiento: false,
      });
      return;
    }
    void runToggle(`prof-${p.id}`, async () => {
      await reservasApi.actualizarEstadoRecursoOrquestado('PROFESIONAL', p.id, { activo: true });
      setProfesionales((prev) => prev.map((x) => (x.id === p.id ? { ...x, activo: true } : x)));
      return `Profesional ${p.nombre} ${p.apellido} reactivado (estado de acceso sincronizado).`;
    });
  };

  const handleFormSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const esEdicion = editingId !== null;
      if (tab === 'sedes') {
        const payload = {
          nombre: sedeNombre.trim(),
          direccion: sedeDireccion.trim(),
          telefono: sedeTelefono.trim() || undefined,
          ...(esEdicion ? {} : { activa: true }),
        };
        if (esEdicion) {
          await catalogoApi.actualizarSede(editingId, payload);
          setSuccessMsg('Sede actualizada correctamente.');
        } else {
          await catalogoApi.crearSede(payload);
          setSuccessMsg('Sede registrada correctamente.');
        }
      } else if (tab === 'consultorios') {
        const payload = {
          sedeId: Number(consSedeId),
          codigoNombre: consCodigo.trim(),
          ...(esEdicion ? {} : { operativo: true }),
        };
        if (esEdicion) {
          await catalogoApi.actualizarConsultorio(editingId, payload);
          setSuccessMsg('Consultorio actualizado correctamente.');
        } else {
          await catalogoApi.crearConsultorio(payload);
          setSuccessMsg('Consultorio registrado correctamente.');
        }
      } else if (tab === 'equipamientos') {
        const payload = {
          sedeId: Number(eqSedeId),
          nombre: eqNombre.trim(),
          codigoInventario: eqCodigo.trim(),
          ...(esEdicion ? {} : { operativo: true }),
        };
        if (esEdicion) {
          await catalogoApi.actualizarEquipamiento(editingId, payload);
          setSuccessMsg('Equipamiento actualizado correctamente.');
        } else {
          await catalogoApi.crearEquipamiento(payload);
          setSuccessMsg('Equipamiento registrado correctamente.');
        }
      } else if (tab === 'especialidades') {
        const payload = {
          nombre: espNombre.trim(),
          descripcion: espDesc.trim() || undefined,
          ...(esEdicion ? {} : { activa: true }),
        };
        if (esEdicion) {
          await catalogoApi.actualizarEspecialidad(editingId, payload);
          setSuccessMsg('Especialidad actualizada correctamente.');
        } else {
          await catalogoApi.crearEspecialidad(payload);
          setSuccessMsg('Especialidad creada correctamente.');
        }
      } else if (tab === 'servicios') {
        const payload = {
          especialidadId: Number(servEspId),
          nombre: servNombre.trim(),
          descripcion: servDesc.trim() || undefined,
          duracionMinutos: Number(servDuracion),
          costo: Number(servCosto),
          ...(esEdicion ? {} : { activo: true }),
          equipamientosIds: servEqIds,
        };
        if (esEdicion) {
          await catalogoApi.actualizarServicio(editingId, payload);
          setSuccessMsg('Servicio médico actualizado correctamente.');
        } else {
          await catalogoApi.crearServicio(payload);
          setSuccessMsg('Servicio médico configurado correctamente.');
        }
      } else if (tab === 'profesionales') {
        if (esEdicion) {
          await catalogoApi.actualizarProfesional(editingId, {
            especialidadId: Number(profEspId),
            consultoriosIds: profConsIds,
            matricula: profMatricula.trim(),
            nombre: profNombre.trim(),
            apellido: profApellido.trim(),
            email: profEmail.trim(),
            telefonoWhatsapp: profTelefono.trim() || undefined,
            serviciosIds: profServIds,
          });
          setSuccessMsg('Datos del profesional actualizados correctamente.');
        } else {
          await catalogoApi.crearProfesional({
            username: profUsername.trim() || undefined,
            password: profPassword,
            especialidadId: Number(profEspId),
            consultoriosIds: profConsIds,
            matricula: profMatricula.trim(),
            nombre: profNombre.trim(),
            apellido: profApellido.trim(),
            email: profEmail.trim(),
            telefonoWhatsapp: profTelefono.trim() || undefined,
            activo: true,
            serviciosIds: profServIds,
          });
          setSuccessMsg(
            'Profesional registrado con cuenta de acceso habilitada.',
          );
        }
      }

      setFormOpen(false);
      setEditingId(null);
      await cargarTodo();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      await reservasApi.eliminarRecursoSeguro(deleteTarget.tipoRecurso, deleteTarget.id);
      const deletedLabel = deleteTarget.label;
      setDeleteTarget(null);
      await cargarTodo();
      setSuccessMsg(`${deletedLabel} eliminado físicamente del catálogo.`);
    } catch (err) {
      setDeleteTarget(null);
      setErrorBanner(formatApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveProfServicios = async () => {
    if (!editProf) return;
    setSaving(true);
    setErrorBanner(null);
    try {
      const updated = await catalogoApi.actualizarServiciosProfesional(editProf.id, {
        serviciosIds: editProfServicios,
      });
      setProfesionales((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setEditProf(null);
      setSuccessMsg(
        `Servicios habilitados actualizados para ${updated.nombre} ${updated.apellido}.`,
      );
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleArrayId = (list: number[], id: number) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const sedeColumns: Array<DataTableColumn<SedeResponseDTO>> = [
    { key: 'id', header: 'ID', mono: true, render: (s) => `#${s.id}` },
    { key: 'nombre', header: 'Sede', render: (s) => <span className="font-medium text-ink">{s.nombre}</span> },
    { key: 'dir', header: 'Dirección', render: (s) => s.direccion },
    { key: 'tel', header: 'Teléfono', mono: true, render: (s) => s.telefono || '—' },
    {
      key: 'activa',
      header: 'Estado',
      render: (s) => (
        <span className={s.activa ? 'rounded-pill bg-success-soft px-3 py-1 text-caption text-success-ink' : 'rounded-pill bg-error-soft px-3 py-1 text-caption text-error-ink'}>
          {s.activa ? 'Activa' : 'Inactiva'}
        </span>
      ),
    },
    {
      key: 'acc',
      header: 'Acciones',
      align: 'right',
      render: (s) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => openEditSede(s)}
          >
            Editar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={togglingId === `sede-${s.id}`}
            leftIcon={<Power className="h-3.5 w-3.5" />}
            onClick={() => void toggleEstadoSede(s)}
          >
            {s.activa ? 'Dar de baja' : 'Reactivar'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={s.activa}
            title={s.activa ? 'Primero realizá la baja lógica para habilitar la eliminación física' : 'Eliminar físicamente'}
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => {
              setErrorBanner(null);
              setDeleteTarget({
                tipo: 'sedes',
                tipoRecurso: 'SEDE',
                id: s.id,
                label: `Sede "${s.nombre}"`,
                detalleCascada:
                  'Se eliminarán en cascada los consultorios y equipamientos de esta sede si no tiene profesionales ni servicios activos vinculados.',
              });
            }}
          >
            Eliminar
          </Button>
        </div>
      ),
    },
  ];

  const consultorioColumns: Array<DataTableColumn<ConsultorioResponseDTO>> = [
    { key: 'id', header: 'ID', mono: true, render: (c) => `#${c.id}` },
    { key: 'cod', header: 'Consultorio', render: (c) => <span className="font-medium text-ink">{c.codigoNombre}</span> },
    { key: 'sede', header: 'Sede física', render: (c) => c.sedeNombre },
    {
      key: 'op',
      header: 'Estado operativo',
      render: (c) => (
        <span className={c.operativo ? 'rounded-pill bg-success-soft px-3 py-1 text-caption text-success-ink' : 'rounded-pill bg-error-soft px-3 py-1 text-caption text-error-ink'}>
          {c.operativo ? 'Operativo' : 'Mantenimiento'}
        </span>
      ),
    },
    {
      key: 'acc',
      header: 'Acciones',
      align: 'right',
      render: (c) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => openEditConsultorio(c)}
          >
            Editar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={togglingId === `cons-${c.id}`}
            leftIcon={<Power className="h-3.5 w-3.5" />}
            onClick={() => void toggleOperativoConsultorio(c)}
          >
            {c.operativo ? 'Mantenimiento' : 'Habilitar'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={c.operativo}
            title={c.operativo ? 'Primero realizá la baja lógica (Mantenimiento) para habilitar la eliminación física' : 'Eliminar físicamente'}
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => {
              setErrorBanner(null);
              setDeleteTarget({
                tipo: 'consultorios',
                tipoRecurso: 'CONSULTORIO',
                id: c.id,
                label: `Consultorio "${c.codigoNombre}"`,
                detalleCascada:
                  'Solo se permite eliminar si no tiene profesionales ni bloques horarios asociados.',
              });
            }}
          >
            Eliminar
          </Button>
        </div>
      ),
    },
  ];

  const equipamientoColumns: Array<DataTableColumn<EquipamientoResponseDTO>> = [
    { key: 'cod', header: 'Inventario', mono: true, render: (e) => e.codigoInventario },
    { key: 'nombre', header: 'Equipamiento', render: (e) => <span className="font-medium text-ink">{e.nombre}</span> },
    { key: 'sede', header: 'Sede física', render: (e) => e.sedeNombre },
    {
      key: 'op',
      header: 'Estado operativo',
      render: (e) => (
        <span className={e.operativo ? 'rounded-pill bg-success-soft px-3 py-1 text-caption text-success-ink' : 'rounded-pill bg-error-soft px-3 py-1 text-caption text-error-ink'}>
          {e.operativo ? 'Operativo' : 'Mantenimiento'}
        </span>
      ),
    },
    {
      key: 'acc',
      header: 'Acciones',
      align: 'right',
      render: (e) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => openEditEquipamiento(e)}
          >
            Editar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={togglingId === `eq-${e.id}`}
            leftIcon={<Power className="h-3.5 w-3.5" />}
            onClick={() => void toggleOperativoEquipamiento(e)}
          >
            {e.operativo ? 'Mantenimiento' : 'Habilitar'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={e.operativo}
            title={e.operativo ? 'Primero realizá la baja lógica (Mantenimiento) para habilitar la eliminación física' : 'Eliminar físicamente'}
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => {
              setErrorBanner(null);
              setDeleteTarget({
                tipo: 'equipamientos',
                tipoRecurso: 'EQUIPAMIENTO',
                id: e.id,
                label: `Equipamiento "${e.nombre}"`,
                detalleCascada:
                  'Si ningún servicio activo lo requiere, se desvinculará de servicios inactivos y se eliminará del inventario.',
              });
            }}
          >
            Eliminar
          </Button>
        </div>
      ),
    },
  ];

  const especialidadColumns: Array<DataTableColumn<EspecialidadResponseDTO>> = [
    { key: 'id', header: 'ID', mono: true, render: (e) => `#${e.id}` },
    { key: 'nombre', header: 'Especialidad', render: (e) => <span className="font-medium text-ink">{e.nombre}</span> },
    { key: 'desc', header: 'Descripción', render: (e) => e.descripcion || '—' },
    {
      key: 'act',
      header: 'Estado',
      render: (e) => (
        <span className={e.activa ? 'rounded-pill bg-success-soft px-3 py-1 text-caption text-success-ink' : 'rounded-pill bg-error-soft px-3 py-1 text-caption text-error-ink'}>
          {e.activa ? 'Activa' : 'Inactiva'}
        </span>
      ),
    },
    {
      key: 'acc',
      header: 'Acciones',
      align: 'right',
      render: (e) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => openEditEspecialidad(e)}
          >
            Editar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={togglingId === `esp-${e.id}`}
            leftIcon={<Power className="h-3.5 w-3.5" />}
            onClick={() => void toggleEstadoEspecialidad(e)}
          >
            {e.activa ? 'Dar de baja' : 'Reactivar'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={e.activa}
            title={e.activa ? 'Primero realizá la baja lógica para habilitar la eliminación física' : 'Eliminar físicamente'}
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => {
              setErrorBanner(null);
              setDeleteTarget({
                tipo: 'especialidades',
                tipoRecurso: 'ESPECIALIDAD',
                id: e.id,
                label: `Especialidad "${e.nombre}"`,
                detalleCascada:
                  'Se eliminarán en cascada los servicios de esta especialidad si no tiene profesionales asociados.',
              });
            }}
          >
            Eliminar
          </Button>
        </div>
      ),
    },
  ];

  const servicioColumns: Array<DataTableColumn<ServicioResponseDTO>> = [
    { key: 'nombre', header: 'Servicio Médico', render: (s) => <span className="font-medium text-ink">{s.nombre}</span> },
    { key: 'esp', header: 'Especialidad', render: (s) => s.especialidadNombre },
    { key: 'dur', header: 'Duración', mono: true, render: (s) => `${s.duracionMinutos} min` },
    { key: 'costo', header: 'Arancel', align: 'right', mono: true, render: (s) => formatArs(s.costo) },
    {
      key: 'eq',
      header: 'Equipamientos',
      render: (s) =>
        s.equipamientosRequeridos.length === 0 ? (
          <span className="text-caption text-muted">Ninguno</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {s.equipamientosRequeridos.map((eq) => (
              <Badge key={eq.id} variant="neutral">
                {eq.nombre}
              </Badge>
            ))}
          </div>
        ),
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (s) => (
        <span className={s.activo ? 'rounded-pill bg-success-soft px-3 py-1 text-caption text-success-ink' : 'rounded-pill bg-error-soft px-3 py-1 text-caption text-error-ink'}>
          {s.activo ? 'Activo' : 'Inactivo'}
        </span>
      ),
    },
    {
      key: 'acc',
      header: 'Acciones',
      align: 'right',
      render: (s) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => openEditServicio(s)}
          >
            Editar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={togglingId === `srv-${s.id}`}
            leftIcon={<Power className="h-3.5 w-3.5" />}
            onClick={() => void toggleEstadoServicio(s)}
          >
            {s.activo ? 'Dar de baja' : 'Reactivar'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={s.activo}
            title={s.activo ? 'Primero realizá la baja lógica para habilitar la eliminación física' : 'Eliminar físicamente'}
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => {
              setErrorBanner(null);
              setDeleteTarget({
                tipo: 'servicios',
                tipoRecurso: 'SERVICIO',
                id: s.id,
                label: `Servicio "${s.nombre}"`,
                detalleCascada:
                  'Se desvinculará de profesionales y equipamientos requeridos y se eliminará del catálogo.',
              });
            }}
          >
            Eliminar
          </Button>
        </div>
      ),
    },
  ];

  const profesionalColumns: Array<DataTableColumn<ProfesionalResponseDTO>> = [
    { key: 'mat', header: 'Matrícula', mono: true, render: (p) => p.matricula },
    {
      key: 'nombre',
      header: 'Profesional',
      render: (p) => (
        <div>
          <div className="font-medium text-ink">
            {p.nombre} {p.apellido}
          </div>
          <div className="text-caption text-muted">{p.email}</div>
          {p.telefonoWhatsapp && (
            <div className="font-mono-tabular text-caption text-muted">{p.telefonoWhatsapp}</div>
          )}
        </div>
      ),
    },
    { key: 'esp', header: 'Especialidad', render: (p) => p.especialidadNombre },
    {
      key: 'cons',
      header: 'Ubicaciones y Modalidad',
      render: (p) => (
        <div className="flex flex-wrap gap-1">
          {(p.consultorios ?? []).map((c) => (
            <Badge key={c.id} variant="neutral">
              {c.sedeNombre} · {c.codigoNombre}
            </Badge>
          ))}
          {p.atiendeDomicilio && <Badge variant="accent">A domicilio</Badge>}
          {(p.consultorios ?? []).length === 0 && !p.atiendeDomicilio && (
            <span className="text-caption text-muted">Sin ubicaciones</span>
          )}
        </div>
      ),
    },
    {
      key: 'servs',
      header: 'Servicios habilitados',
      render: (p) => (
        <div className="flex flex-wrap gap-1">
          {p.serviciosHabilitadosIds.map((sid) => (
            <Badge key={sid} variant="accent">
              {servMap.get(sid)?.nombre ?? `#${sid}`}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (p) => (
        <span className={p.activo ? 'rounded-pill bg-success-soft px-3 py-1 text-caption text-success-ink' : 'rounded-pill bg-error-soft px-3 py-1 text-caption text-error-ink'}>
          {p.activo ? 'Activo' : 'Inactivo'}
        </span>
      ),
    },
    {
      key: 'acc',
      header: 'Acciones',
      align: 'right',
      render: (p) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => openEditProfesional(p)}
          >
            Editar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Settings2 className="h-3.5 w-3.5" />}
            onClick={() => {
              setErrorBanner(null);
              setEditProf(p);
              setEditProfServicios(p.serviciosHabilitadosIds);
            }}
          >
            Servicios
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={togglingId === `prof-${p.id}`}
            leftIcon={<Power className="h-3.5 w-3.5" />}
            onClick={() => void toggleEstadoProfesional(p)}
          >
            {p.activo ? 'Dar de baja' : 'Reactivar'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={p.activo}
            title={p.activo ? 'Primero realizá la baja lógica para habilitar la eliminación física' : 'Eliminar físicamente'}
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => {
              setErrorBanner(null);
              setDeleteTarget({
                tipo: 'profesionales',
                tipoRecurso: 'PROFESIONAL',
                id: p.id,
                label: `Profesional "${p.nombre} ${p.apellido}"`,
                detalleCascada:
                  'Se eliminarán sus horarios semanales, bloqueos puntuales, servicios habilitados y su cuenta de acceso en Keycloak.',
              });
            }}
          >
            Eliminar
          </Button>
        </div>
      ),
    },
  ];

  const tabCreateTitles: Record<CatalogoTab, string> = {
    sedes: 'Nueva sede física',
    consultorios: 'Nuevo consultorio físico',
    equipamientos: 'Nuevo equipamiento de diagnóstico',
    especialidades: 'Nueva especialidad médica',
    servicios: 'Nuevo servicio médico',
    profesionales: 'Nuevo profesional',
  };

  const tabEditTitles: Record<CatalogoTab, string> = {
    sedes: 'Editar sede física',
    consultorios: 'Editar consultorio físico',
    equipamientos: 'Editar equipamiento de diagnóstico',
    especialidades: 'Editar especialidad médica',
    servicios: 'Editar servicio médico',
    profesionales: 'Editar profesional',
  };

  const searchPlaceholders: Record<CatalogoTab, string> = {
    sedes: 'Buscar por nombre, dirección o teléfono...',
    consultorios: 'Buscar por código de consultorio o sede...',
    equipamientos: 'Buscar por nombre, inventario o sede...',
    especialidades: 'Buscar especialidad o descripción...',
    servicios: 'Buscar prestación, especialidad o equipo...',
    profesionales: 'Buscar por nombre, matrícula, email o consultorio...',
  };

  const showSedeFilter =
    tab === 'consultorios' || tab === 'equipamientos' || tab === 'profesionales';
  const showEspFilter = tab === 'servicios' || tab === 'profesionales';
  const usesOperativoLabels = tab === 'consultorios' || tab === 'equipamientos';
  const esEdicion = editingId !== null;

  return (
    <div className="space-y-6">
      {successMsg && (
        <AlertBanner variant="success" title="Catálogo actualizado" onDismiss={() => setSuccessMsg(null)}>
          {successMsg}
        </AlertBanner>
      )}
      {errorBanner && !formOpen && (
        <AlertBanner
          variant="error"
          title={errorBanner.title}
          onDismiss={() => setErrorBanner(null)}
        >
          <div>{errorBanner.message}</div>
          {errorBanner.correlationId && (
            <div className="mt-1 font-mono-tabular text-caption opacity-80">
              ID de trazabilidad: {errorBanner.correlationId}
            </div>
          )}
        </AlertBanner>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <NavPillGroup<CatalogoTab>
          ariaLabel="Secciones de catálogo clínico"
          value={tab}
          onChange={handleTabChange}
          items={[
            { id: 'sedes', label: 'Sedes', count: sedes.length },
            { id: 'consultorios', label: 'Consultorios', count: consultorios.length },
            { id: 'equipamientos', label: 'Equipamientos', count: equipamientos.length },
            { id: 'especialidades', label: 'Especialidades', count: especialidades.length },
            { id: 'servicios', label: 'Servicios', count: servicios.length },
            { id: 'profesionales', label: 'Profesionales', count: profesionales.length },
          ]}
        />
        <Button
          variant="primary"
          className="w-full sm:w-auto"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={openCreateModal}
        >
          {tabCreateTitles[tab]}
        </Button>
      </div>

      <Card padding="sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className={showSedeFilter && showEspFilter ? 'lg:col-span-5' : showSedeFilter || showEspFilter ? 'lg:col-span-6' : 'lg:col-span-9'}>
            <Input
              label="Buscar"
              placeholder={searchPlaceholders[tab]}
              leftIcon={<Search className="h-4 w-4" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          {showSedeFilter && (
            <div className={showEspFilter ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <Select
                label="Sede"
                value={sedeFilter}
                onChange={(e) => setSedeFilter(e.target.value)}
                options={[
                  { value: '', label: 'Todas las sedes' },
                  ...sedes.map((s) => ({ value: String(s.id), label: s.nombre })),
                ]}
              />
            </div>
          )}
          {showEspFilter && (
            <div className={showSedeFilter ? 'lg:col-span-3' : 'lg:col-span-3'}>
              <Select
                label="Especialidad"
                value={especialidadFilter}
                onChange={(e) => setEspecialidadFilter(e.target.value)}
                options={[
                  { value: '', label: 'Todas las especialidades' },
                  ...especialidades.map((e) => ({ value: String(e.id), label: e.nombre })),
                ]}
              />
            </div>
          )}
          <div className={showSedeFilter && showEspFilter ? 'lg:col-span-2' : 'lg:col-span-3'}>
            <Select
              label="Estado"
              value={estadoFilter}
              onChange={(e) => setEstadoFilter(e.target.value as EstadoCatalogoFilter)}
              options={
                usesOperativoLabels
                  ? [
                      { value: 'todos', label: 'Todos los estados' },
                      { value: 'activo', label: 'Operativos' },
                      { value: 'inactivo', label: 'En mantenimiento' },
                    ]
                  : [
                      { value: 'todos', label: 'Todos los estados' },
                      { value: 'activo', label: 'Activos' },
                      { value: 'inactivo', label: 'Inactivos' },
                    ]
              }
            />
          </div>
        </div>
        {hasActiveFilters && (
          <div className="mt-3 flex justify-end border-t border-hairline-soft pt-3">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<X className="h-3.5 w-3.5" />}
              onClick={clearFilters}
            >
              Limpiar
            </Button>
          </div>
        )}
      </Card>

      {tab === 'sedes' && (
        <DataTable columns={sedeColumns} rows={filteredSedes} rowKey={(r) => r.id} loading={loading} emptyTitle="No se encontraron sedes con esos filtros" />
      )}
      {tab === 'consultorios' && (
        <DataTable
          columns={consultorioColumns}
          rows={filteredConsultorios}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No se encontraron consultorios con esos filtros"
        />
      )}
      {tab === 'equipamientos' && (
        <DataTable
          columns={equipamientoColumns}
          rows={filteredEquipamientos}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No se encontraron equipamientos con esos filtros"
        />
      )}
      {tab === 'especialidades' && (
        <DataTable
          columns={especialidadColumns}
          rows={filteredEspecialidades}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No se encontraron especialidades con esos filtros"
        />
      )}
      {tab === 'servicios' && (
        <DataTable
          columns={servicioColumns}
          rows={filteredServicios}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No se encontraron servicios con esos filtros"
        />
      )}
      {tab === 'profesionales' && (
        <DataTable
          columns={profesionalColumns}
          rows={filteredProfesionales}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No se encontraron profesionales con esos filtros"
        />
      )}

      {/* Modal unificado creación / edición por pestaña */}
      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingId(null);
          setErrorBanner(null);
        }}
        title={esEdicion ? tabEditTitles[tab] : tabCreateTitles[tab]}
        size={tab === 'profesionales' || tab === 'servicios' ? 'lg' : 'md'}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
                setErrorBanner(null);
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="admin-catalogo-form" variant="primary" loading={saving}>
              {esEdicion ? 'Guardar cambios' : 'Guardar'}
            </Button>
          </>
        }
      >
        <form id="admin-catalogo-form" className="space-y-4" onSubmit={(e) => void handleFormSubmit(e)}>
          {errorBanner && (
            <AlertBanner
              variant="error"
              title={errorBanner.title}
              onDismiss={() => setErrorBanner(null)}
            >
              <div>{errorBanner.message}</div>
              {errorBanner.correlationId && (
                <div className="mt-1 font-mono-tabular text-caption opacity-80">
                  ID de trazabilidad: {errorBanner.correlationId}
                </div>
              )}
            </AlertBanner>
          )}

          {tab === 'sedes' && (
            <>
              <Input
                label="Nombre de la sede"
                required
                value={sedeNombre}
                onChange={(e) => setSedeNombre(e.target.value)}
              />
              <Input
                label="Dirección"
                required
                value={sedeDireccion}
                onChange={(e) => setSedeDireccion(e.target.value)}
              />
              <Input
                label="Teléfono"
                mono
                value={sedeTelefono}
                onChange={(e) => setSedeTelefono(e.target.value)}
              />
            </>
          )}

          {tab === 'consultorios' && (
            <>
              <Select
                label="Sede física"
                required
                value={consSedeId}
                onChange={(e) => setConsSedeId(e.target.value)}
                options={sedes.map((s) => ({ value: String(s.id), label: s.nombre }))}
              />
              <Input
                label="Código o nombre (ej. Box 103)"
                required
                value={consCodigo}
                onChange={(e) => setConsCodigo(e.target.value)}
              />
            </>
          )}

          {tab === 'equipamientos' && (
            <>
              <Select
                label="Sede física"
                required
                value={eqSedeId}
                onChange={(e) => setEqSedeId(e.target.value)}
                options={sedes.map((s) => ({ value: String(s.id), label: s.nombre }))}
              />
              <Input
                label="Nombre del equipo"
                required
                value={eqNombre}
                onChange={(e) => setEqNombre(e.target.value)}
              />
              <Input
                label="Código de inventario"
                mono
                required
                value={eqCodigo}
                onChange={(e) => setEqCodigo(e.target.value)}
              />
            </>
          )}

          {tab === 'especialidades' && (
            <>
              <Input
                label="Nombre"
                required
                value={espNombre}
                onChange={(e) => setEspNombre(e.target.value)}
              />
              <Input
                label="Descripción"
                value={espDesc}
                onChange={(e) => setEspDesc(e.target.value)}
              />
            </>
          )}

          {tab === 'servicios' && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Especialidad"
                  required
                  value={servEspId}
                  onChange={(e) => setServEspId(e.target.value)}
                  options={especialidades.map((e) => ({ value: String(e.id), label: e.nombre }))}
                />
                <Input
                  label="Nombre del servicio"
                  required
                  value={servNombre}
                  onChange={(e) => setServNombre(e.target.value)}
                />
                <Input
                  label="Duración (minutos)"
                  type="number"
                  min={5}
                  mono
                  required
                  value={servDuracion}
                  onChange={(e) => setServDuracion(e.target.value)}
                />
                <Input
                  label="Costo (ARS)"
                  type="number"
                  step="0.01"
                  min={0}
                  mono
                  required
                  value={servCosto}
                  onChange={(e) => setServCosto(e.target.value)}
                />
              </div>
              <Input
                label="Descripción"
                value={servDesc}
                onChange={(e) => setServDesc(e.target.value)}
              />
              <div className="space-y-2">
                <div className="text-body-sm font-medium text-ink">
                  Equipamientos requeridos
                </div>
                <div className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto rounded-md border border-hairline p-3 sm:grid-cols-2">
                  {equipamientos.map((eq) => (
                    <label key={eq.id} className="flex items-center gap-2 text-body-sm text-body">
                      <input
                        type="checkbox"
                        checked={servEqIds.includes(eq.id)}
                        onChange={() => setServEqIds((prev) => toggleArrayId(prev, eq.id))}
                      />
                      <span>
                        {eq.nombre} ({eq.sedeNombre})
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'profesionales' && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {!esEdicion && (
                  <>
                    <Input
                      label="Usuario de acceso"
                      placeholder="Opcional (si se omite, usa el email)"
                      value={profUsername}
                      onChange={(e) => setProfUsername(e.target.value)}
                    />
                    <Input
                      label="Contraseña inicial"
                      type="password"
                      required
                      minLength={8}
                      placeholder="Mínimo 8 caracteres"
                      value={profPassword}
                      onChange={(e) => setProfPassword(e.target.value)}
                    />
                  </>
                )}
                <Input
                  label="Matrícula"
                  mono
                  required
                  value={profMatricula}
                  onChange={(e) => setProfMatricula(e.target.value)}
                />
                <Input
                  label="Teléfono / WhatsApp"
                  mono
                  placeholder="+5493515551234 (opcional)"
                  value={profTelefono}
                  onChange={(e) => setProfTelefono(e.target.value)}
                />
                <Input
                  label="Nombre"
                  required
                  value={profNombre}
                  onChange={(e) => setProfNombre(e.target.value)}
                />
                <Input
                  label="Apellido"
                  required
                  value={profApellido}
                  onChange={(e) => setProfApellido(e.target.value)}
                />
                <Input
                  label="Email"
                  type="email"
                  required
                  value={profEmail}
                  onChange={(e) => setProfEmail(e.target.value)}
                />
                <Select
                  label="Especialidad"
                  required
                  value={profEspId}
                  onChange={(e) => setProfEspId(e.target.value)}
                  options={especialidades.map((e) => ({ value: String(e.id), label: e.nombre }))}
                />
              </div>
              <div className="space-y-2">
                <div className="text-body-sm font-medium text-ink">
                  Consultorios asignados (opcional: dejá vacío si solo atiende a domicilio)
                </div>
                <div className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto rounded-md border border-hairline p-3 sm:grid-cols-2">
                  {consultorios.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-body-sm text-body">
                      <input
                        type="checkbox"
                        checked={profConsIds.includes(c.id)}
                        onChange={() => setProfConsIds((prev) => toggleArrayId(prev, c.id))}
                      />
                      <span>
                        {c.sedeNombre} · {c.codigoNombre}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-body-sm font-medium text-ink">Servicios habilitados</div>
                <div className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto rounded-md border border-hairline p-3 sm:grid-cols-2">
                  {servicios.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-body-sm text-body">
                      <input
                        type="checkbox"
                        checked={profServIds.includes(s.id)}
                        onChange={() => setProfServIds((prev) => toggleArrayId(prev, s.id))}
                      />
                      <span>{s.nombre}</span>
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Modal editar servicios habilitados */}
      <Modal
        open={Boolean(editProf)}
        onClose={() => setEditProf(null)}
        title={`Servicios habilitados · ${editProf?.nombre ?? ''} ${editProf?.apellido ?? ''}`}
        description="Seleccioná las prestaciones médicas que realiza este profesional."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditProf(null)}>
              Cancelar
            </Button>
            <Button variant="primary" loading={saving} onClick={() => void handleSaveProfServicios()}>
              Guardar cambios
            </Button>
          </>
        }
      >
        <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto rounded-md border border-hairline p-3">
          {servicios.map((s) => (
            <label key={s.id} className="flex items-center gap-2.5 text-body-sm text-body">
              <input
                type="checkbox"
                checked={editProfServicios.includes(s.id)}
                onChange={() => setEditProfServicios((prev) => toggleArrayId(prev, s.id))}
              />
              <span className="font-medium text-ink">{s.nombre}</span>
              <span className="text-caption text-muted">({s.especialidadNombre})</span>
            </label>
          ))}
        </div>
      </Modal>

      {/* Modal confirmación baja lógica orquestada (Fase 1) */}
      <Modal
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        title={deactivateTarget?.esMantenimiento ? 'Pasar recurso a mantenimiento' : 'Confirmar baja lógica'}
        description="Verificamos los turnos futuros vinculados antes de aplicar la indisponibilidad en el catálogo."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeactivateTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={deactivating}
              disabled={loadingImpacto}
              leftIcon={<Power className="h-4 w-4" />}
              onClick={() => void handleConfirmDeactivate()}
            >
              Confirmar baja lógica
            </Button>
          </>
        }
      >
        {deactivateTarget && (
          <div className="space-y-4">
            <div className="rounded-md bg-surface-soft px-4 py-3 text-body-sm">
              <span className="text-muted">Recurso seleccionado: </span>
              <strong className="text-ink">{deactivateTarget.label}</strong>
            </div>

            {loadingImpacto && (
              <div className="rounded-lg border border-hairline bg-surface-soft px-4 py-3 text-body-sm text-muted">
                Analizando impacto en la agenda de reservas...
              </div>
            )}

            {impactoError && (
              <AlertBanner variant="warning" title="No se pudo consultar el impacto previo">
                {impactoError}
              </AlertBanner>
            )}

            {!loadingImpacto && impacto && (
              impacto.turnosFuturosActivos > 0 ? (
                <AlertBanner variant="warning" title="Turnos futuros comprometidos">
                  Existen <strong className="font-mono-tabular">{impacto.turnosFuturosActivos}</strong> turno(s) futuro(s) en estado RESERVADO o CONFIRMADO vinculados a este recurso.
                </AlertBanner>
              ) : (
                <AlertBanner variant="info" title="Sin turnos futuros afectados">
                  No hay turnos futuros activos vinculados. Podés deshabilitar el recurso sin afectar citas vigentes.
                </AlertBanner>
              )
            )}

            <label className="flex items-start gap-2.5 rounded-md border border-hairline p-3 text-body-sm text-body">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={deactivateReprogramar}
                onChange={(e) => setDeactivateReprogramar(e.target.checked)}
              />
              <span>
                Pasar los turnos futuros activos a <strong className="text-ink">PENDIENTE_REPROGRAMACION</strong> y notificar a los pacientes (reprogramación prioritaria sin doble cobro).
              </span>
            </label>

            <Input
              label="Motivo operativo (opcional)"
              placeholder="Ej. Mantenimiento programado, remodelación de box o ausencia prolongada"
              maxLength={250}
              value={deactivateMotivo}
              onChange={(e) => setDeactivateMotivo(e.target.value)}
            />
          </div>
        )}
      </Modal>

      {/* Modal confirmación de baja física segura (Fase 2) */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirmar eliminación física"
        description="Validamos la integridad referencial con ms-reservas antes de eliminar el registro de la base de datos."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={deleting}
              disabled={loadingImpacto || Boolean(impacto && !impacto.eliminacionFisicaPermitida)}
              leftIcon={<Trash2 className="h-4 w-4" />}
              onClick={() => void handleConfirmDelete()}
            >
              Confirmar eliminación
            </Button>
          </>
        }
      >
        {deleteTarget && (
          <div className="space-y-4">
            {loadingImpacto && (
              <div className="rounded-lg border border-hairline bg-surface-soft px-4 py-3 text-body-sm text-muted">
                Verificando historial de turnos en reservas...
              </div>
            )}

            {impactoError && (
              <AlertBanner variant="warning" title="Verificación previa pendiente">
                {impactoError}. El backend volverá a validar antes de eliminar.
              </AlertBanner>
            )}

            {!loadingImpacto && impacto && !impacto.eliminacionFisicaPermitida ? (
              <AlertBanner variant="error" title="Eliminación bloqueada por integridad en reservas">
                Existen <strong className="font-mono-tabular">{impacto.totalTurnosHistoricos}</strong> turno(s) registrado(s) en reservas ({impacto.turnosFuturosActivos} futuro(s) activo(s)) que referencian a este recurso. Conservá la baja lógica para preservar el historial clínico y de pagos.
              </AlertBanner>
            ) : (
              <AlertBanner variant="warning" title="Acción irreversible">
                {deleteTarget.detalleCascada}
              </AlertBanner>
            )}

            {!loadingImpacto && impacto && impacto.eliminacionFisicaPermitida && (
              <AlertBanner variant="info" title="Sin historial de turnos">
                0 turnos registrados en reservas referencian este recurso. Es seguro eliminarlo físicamente.
              </AlertBanner>
            )}

            <div className="rounded-md bg-surface-soft px-4 py-3 text-body-sm">
              <span className="text-muted">Registro seleccionado: </span>
              <strong className="text-ink">{deleteTarget.label}</strong>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
