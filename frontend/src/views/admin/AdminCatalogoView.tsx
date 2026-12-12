import { Plus, Power, Search, Settings2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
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
  ProfesionalResponseDTO,
  SedeResponseDTO,
  ServicioResponseDTO,
} from '@/types/api';

type CatalogoTab =
  | 'sedes'
  | 'consultorios'
  | 'equipamientos'
  | 'especialidades'
  | 'servicios'
  | 'profesionales';

type EstadoCatalogoFilter = 'todos' | 'activo' | 'inactivo';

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

  // Modales de creación
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);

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
  const [profConsId, setProfConsId] = useState('');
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
      if (consD[0]) {
        setProfConsId((prev) => prev || String(consD[0].id));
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

  const servMap = useMemo(() => new Map(servicios.map((s) => [s.id, s])), [servicios]);

  const handleTabChange = (nextTab: CatalogoTab) => {
    setTab(nextTab);
    setSearchQuery('');
    setSedeFilter('');
    setEspecialidadFilter('');
    setEstadoFilter('todos');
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
      if (sedeFilter && String(p.sedeId) !== sedeFilter) return false;
      if (especialidadFilter && String(p.especialidadId) !== especialidadFilter) return false;
      if (estadoFilter === 'activo' && !p.activo) return false;
      if (estadoFilter === 'inactivo' && p.activo) return false;
      if (q) {
        const full = `${p.nombre} ${p.apellido}`.toLowerCase();
        const match =
          full.includes(q) ||
          p.matricula.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          p.sedeNombre.toLowerCase().includes(q) ||
          p.consultorioCodigo.toLowerCase().includes(q) ||
          p.especialidadNombre.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [profesionales, searchQuery, sedeFilter, especialidadFilter, estadoFilter]);

  const toggleOperativoConsultorio = async (c: ConsultorioResponseDTO) => {
    setTogglingId(`cons-${c.id}`);
    setErrorBanner(null);
    try {
      const updated = await catalogoApi.actualizarEstadoConsultorio(c.id, {
        operativo: !c.operativo,
      });
      setConsultorios((prev) => prev.map((x) => (x.id === c.id ? updated : x)));
      setSuccessMsg(
        `Consultorio ${updated.codigoNombre} marcado como ${updated.operativo ? 'Operativo' : 'En mantenimiento'}.`,
      );
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setTogglingId(null);
    }
  };

  const toggleOperativoEquipamiento = async (eq: EquipamientoResponseDTO) => {
    setTogglingId(`eq-${eq.id}`);
    setErrorBanner(null);
    try {
      const updated = await catalogoApi.actualizarEstadoEquipamiento(eq.id, {
        operativo: !eq.operativo,
      });
      setEquipamientos((prev) => prev.map((x) => (x.id === eq.id ? updated : x)));
      setSuccessMsg(
        `Equipamiento ${updated.nombre} marcado como ${updated.operativo ? 'Operativo' : 'En mantenimiento'}.`,
      );
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setTogglingId(null);
    }
  };

  const handleCreateSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      if (tab === 'sedes') {
        await catalogoApi.crearSede({
          nombre: sedeNombre.trim(),
          direccion: sedeDireccion.trim(),
          telefono: sedeTelefono.trim() || undefined,
          activa: true,
        });
        setSedeNombre('');
        setSedeDireccion('');
        setSedeTelefono('');
        setSuccessMsg('Sede registrada correctamente.');
      } else if (tab === 'consultorios') {
        await catalogoApi.crearConsultorio({
          sedeId: Number(consSedeId),
          codigoNombre: consCodigo.trim(),
          operativo: true,
        });
        setConsCodigo('');
        setSuccessMsg('Consultorio registrado correctamente.');
      } else if (tab === 'equipamientos') {
        await catalogoApi.crearEquipamiento({
          sedeId: Number(eqSedeId),
          nombre: eqNombre.trim(),
          codigoInventario: eqCodigo.trim(),
          operativo: true,
        });
        setEqNombre('');
        setEqCodigo('');
        setSuccessMsg('Equipamiento registrado correctamente.');
      } else if (tab === 'especialidades') {
        await catalogoApi.crearEspecialidad({
          nombre: espNombre.trim(),
          descripcion: espDesc.trim() || undefined,
          activa: true,
        });
        setEspNombre('');
        setEspDesc('');
        setSuccessMsg('Especialidad creada correctamente.');
      } else if (tab === 'servicios') {
        await catalogoApi.crearServicio({
          especialidadId: Number(servEspId),
          nombre: servNombre.trim(),
          descripcion: servDesc.trim() || undefined,
          duracionMinutos: Number(servDuracion),
          costo: Number(servCosto),
          activo: true,
          equipamientosIds: servEqIds,
        });
        setServNombre('');
        setServDesc('');
        setServEqIds([]);
        setSuccessMsg('Servicio médico configurado correctamente.');
      } else if (tab === 'profesionales') {
        await catalogoApi.crearProfesional({
          username: profUsername.trim() || undefined,
          password: profPassword,
          especialidadId: Number(profEspId),
          consultorioFijoId: Number(profConsId),
          matricula: profMatricula.trim(),
          nombre: profNombre.trim(),
          apellido: profApellido.trim(),
          email: profEmail.trim(),
          telefonoWhatsapp: profTelefono.trim() || undefined,
          activo: true,
          serviciosIds: profServIds,
        });
        setProfUsername('');
        setProfPassword('');
        setProfMatricula('');
        setProfNombre('');
        setProfApellido('');
        setProfEmail('');
        setProfTelefono('');
        setProfServIds([]);
        setSuccessMsg(
          'Profesional registrado con cuenta de acceso habilitada y vinculado a su consultorio fijo.',
        );
      }

      setCreateOpen(false);
      await cargarTodo();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setSaving(false);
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
      header: 'Acción',
      align: 'right',
      render: (c) => (
        <Button
          variant="secondary"
          size="sm"
          loading={togglingId === `cons-${c.id}`}
          leftIcon={<Power className="h-3.5 w-3.5" />}
          onClick={() => void toggleOperativoConsultorio(c)}
        >
          {c.operativo ? 'Poner en mantenimiento' : 'Habilitar'}
        </Button>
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
      header: 'Acción',
      align: 'right',
      render: (e) => (
        <Button
          variant="secondary"
          size="sm"
          loading={togglingId === `eq-${e.id}`}
          leftIcon={<Power className="h-3.5 w-3.5" />}
          onClick={() => void toggleOperativoEquipamiento(e)}
        >
          {e.operativo ? 'Mantenimiento' : 'Habilitar'}
        </Button>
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
      render: (e) => <Badge variant={e.activa ? 'accent' : 'neutral'}>{e.activa ? 'Activa' : 'Inactiva'}</Badge>,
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
      header: 'Sede y Consultorio',
      render: (p) => `${p.sedeNombre} · ${p.consultorioCodigo}`,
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
      key: 'acc',
      header: 'Acción',
      align: 'right',
      render: (p) => (
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Settings2 className="h-3.5 w-3.5" />}
          onClick={() => {
            setEditProf(p);
            setEditProfServicios(p.serviciosHabilitadosIds);
          }}
        >
          Servicios
        </Button>
      ),
    },
  ];

  const tabTitles: Record<CatalogoTab, string> = {
    sedes: 'Nueva sede física',
    consultorios: 'Nuevo consultorio físico',
    equipamientos: 'Nuevo equipamiento de diagnóstico',
    especialidades: 'Nueva especialidad médica',
    servicios: 'Nuevo servicio médico',
    profesionales: 'Nuevo profesional',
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

  return (
    <div className="space-y-6">
      {successMsg && (
        <AlertBanner variant="success" title="Catálogo actualizado" onDismiss={() => setSuccessMsg(null)}>
          {successMsg}
        </AlertBanner>
      )}
      {errorBanner && (
        <AlertBanner
          variant="error"
          title={errorBanner.title}
          onDismiss={() => setErrorBanner(null)}
        >
          {errorBanner.message}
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
          onClick={() => setCreateOpen(true)}
        >
          {tabTitles[tab]}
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

      {/* Modal creación por pestaña */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={tabTitles[tab]}
        size={tab === 'profesionales' || tab === 'servicios' ? 'lg' : 'md'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="admin-create-form" variant="primary" loading={saving}>
              Guardar
            </Button>
          </>
        }
      >
        <form id="admin-create-form" className="space-y-4" onSubmit={(e) => void handleCreateSubmit(e)}>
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
                  min={1}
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
              <Select
                label="Consultorio asignado"
                required
                value={profConsId}
                onChange={(e) => setProfConsId(e.target.value)}
                options={consultorios.map((c) => ({
                  value: String(c.id),
                  label: `${c.sedeNombre} · ${c.codigoNombre}`,
                }))}
              />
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
    </div>
  );
}
