import {
  Banknote,
  Edit3,
  Layers,
  PackagePlus,
  Plus,
  Search,
  Tags,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import { CuotaStatusBadge, FinancialStatusBadge } from '@/components/booking';
import {
  AlertBanner,
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  NavPillGroup,
  Select,
} from '@/components/ui';
import { formatArs } from '@/lib/scheduleUtils';
import type {
  CategoriaClienteResponseDTO,
  CuentaCorrienteClienteDTO,
  EstadoFinancieroPack,
  PackOfertaDTO,
  PackPacienteResponseDTO,
  PacienteResponseDTO,
  ProfesionalResponseDTO,
  ResumenFinancieroProfesionalDTO,
  ServicioResponseDTO,
  TurnoResponseDTO,
} from '@/types/api';

type SubTab = 'cuentas' | 'packs' | 'categorias';
type EstadoCuentaFilter = 'TODOS' | EstadoFinancieroPack;

interface CobroTarget {
  kind: 'PACK' | 'TURNO';
  cliente: CuentaCorrienteClienteDTO;
  pack?: PackPacienteResponseDTO;
  turno?: TurnoResponseDTO;
}

export function ProfesionalClientesPacksView({
  profesional,
}: {
  profesional: ProfesionalResponseDTO;
}) {
  const [subTab, setSubTab] = useState<SubTab>('cuentas');
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [cuentas, setCuentas] = useState<CuentaCorrienteClienteDTO[]>([]);
  const [resumen, setResumen] = useState<ResumenFinancieroProfesionalDTO | null>(null);
  const [categorias, setCategorias] = useState<CategoriaClienteResponseDTO[]>([]);
  const [packsOferta, setPacksOferta] = useState<PackOfertaDTO[]>([]);
  const [servicios, setServicios] = useState<ServicioResponseDTO[]>([]);

  // Filtros Cuenta Corriente
  const [searchCliente, setSearchCliente] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<EstadoCuentaFilter>('TODOS');

  // Modal Cobro (Turno o Pack)
  const [cobroTarget, setCobroTarget] = useState<CobroTarget | null>(null);
  const [cobroMedio, setCobroMedio] = useState('EFECTIVO');
  const [cobroMonto, setCobroMonto] = useState('');
  const [cobroCuotaNumero, setCobroCuotaNumero] = useState('');
  const [cobroComprobante, setCobroComprobante] = useState('');
  const [cobroObservaciones, setCobroObservaciones] = useState('');
  const [submittingCobro, setSubmittingCobro] = useState(false);

  // Modal Otorgar Pack
  const [otorgarPaciente, setOtorgarPaciente] = useState<{
    pacienteId: number;
    pacienteNombreCompleto: string;
  } | null>(null);
  const [otorgarPackOfertaId, setOtorgarPackOfertaId] = useState('');
  const [otorgarCuotas, setOtorgarCuotas] = useState('');
  const [submittingOtorgar, setSubmittingOtorgar] = useState(false);

  // Modal Buscar paciente por DNI para otorgar pack nuevo
  const [dniModalOpen, setDniModalOpen] = useState(false);
  const [dniBusqueda, setDniBusqueda] = useState('');
  const [buscandoDni, setBuscandoDni] = useState(false);
  const [pacienteEncontradoDni, setPacienteEncontradoDni] = useState<PacienteResponseDTO | null>(null);
  const [dniError, setDniError] = useState<string | null>(null);

  // Modal Oferta de Pack (ABM)
  const [packModalOpen, setPackModalOpen] = useState(false);
  const [editingPack, setEditingPack] = useState<PackOfertaDTO | null>(null);
  const [pkServicioId, setPkServicioId] = useState('');
  const [pkNombre, setPkNombre] = useState('');
  const [pkDescripcion, setPkDescripcion] = useState('');
  const [pkSesiones, setPkSesiones] = useState('4');
  const [pkPrecioTotal, setPkPrecioTotal] = useState('');
  const [pkCuotas, setPkCuotas] = useState('4');
  const [pkVigencia, setPkVigencia] = useState('90');
  const [submittingPack, setSubmittingPack] = useState(false);

  // Modal Categoría de Cliente (ABM)
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoriaClienteResponseDTO | null>(null);
  const [catNombre, setCatNombre] = useState('');
  const [catDescuento, setCatDescuento] = useState('0');
  const [catDefault, setCatDefault] = useState(false);
  const [submittingCat, setSubmittingCat] = useState(false);

  const cargarTodo = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [cuentasD, resumenD, catsD, packsD, servsD] = await Promise.all([
        reservasApi.listarCuentasCorrientes(profesional.id),
        reservasApi.obtenerResumenFinanciero({ profesionalId: profesional.id }),
        reservasApi.listarCategoriasCliente(profesional.id),
        catalogoApi.listarPacks({ profesionalId: profesional.id }),
        catalogoApi.listarServicios(),
      ]);
      setCuentas(cuentasD);
      setResumen(resumenD);
      setCategorias(catsD);
      setPacksOferta(packsD);
      setServicios(servsD);
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [profesional.id]);

  useEffect(() => {
    void cargarTodo();
  }, [cargarTodo]);

  const servMap = useMemo(() => new Map(servicios.map((s) => [s.id, s])), [servicios]);
  const serviciosHabilitados = useMemo(
    () =>
      servicios
        .filter((s) => s.activo && profesional.serviciosHabilitadosIds.includes(s.id))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [servicios, profesional.serviciosHabilitadosIds],
  );
  const categoriasActivas = useMemo(
    () => categorias.filter((c) => c.activo),
    [categorias],
  );
  const packsOfertaActivos = useMemo(
    () => packsOferta.filter((p) => p.activo),
    [packsOferta],
  );

  const cuentasFiltradas = useMemo(() => {
    const q = searchCliente.trim().toLowerCase();
    return cuentas.filter((c) => {
      if (estadoFilter !== 'TODOS' && c.estadoCuenta !== estadoFilter) return false;
      if (q) {
        const hay = `${c.pacienteNombreCompleto} ${c.dni} ${c.email} ${c.categoriaNombre}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cuentas, searchCliente, estadoFilter]);

  const handleCambioCategoria = async (pacienteId: number, categoriaIdStr: string) => {
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      await reservasApi.asignarCategoriaPaciente(pacienteId, {
        profesionalId: profesional.id,
        categoriaId: Number(categoriaIdStr),
      });
      setSuccessMsg('Categoría de descuento del cliente actualizada.');
      await cargarTodo();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    }
  };

  const openCobroPack = (cliente: CuentaCorrienteClienteDTO, pack: PackPacienteResponseDTO) => {
    const cuotaAct = pack.cuotas.find((q) => q.numeroCuota === pack.cuotaActualNumero);
    const defaultMonto = cuotaAct && cuotaAct.saldoPendiente > 0
      ? cuotaAct.saldoPendiente
      : pack.saldoPendiente;
    setCobroTarget({ kind: 'PACK', cliente, pack });
    setCobroMedio(pack.medioPagoPreferido || 'EFECTIVO');
    setCobroMonto(String(defaultMonto));
    setCobroCuotaNumero('');
    setCobroComprobante('');
    setCobroObservaciones('');
    setErrorBanner(null);
  };

  const openCobroTurno = (cliente: CuentaCorrienteClienteDTO, turno: TurnoResponseDTO) => {
    setCobroTarget({ kind: 'TURNO', cliente, turno });
    setCobroMedio(turno.medioPagoPreferido || 'EFECTIVO');
    setCobroMonto(String(turno.saldoPendiente));
    setCobroCuotaNumero('');
    setCobroComprobante('');
    setCobroObservaciones('');
    setErrorBanner(null);
  };

  const cobroSaldoObjetivo = useMemo(() => {
    if (!cobroTarget) return 0;
    return cobroTarget.kind === 'PACK'
      ? (cobroTarget.pack?.saldoPendiente ?? 0)
      : (cobroTarget.turno?.saldoPendiente ?? 0);
  }, [cobroTarget]);

  const cobroMontoNum = Number(cobroMonto) || 0;
  const cobroExcedente =
    cobroMedio !== 'SALDO_FAVOR' && cobroMontoNum > cobroSaldoObjetivo
      ? Number((cobroMontoNum - cobroSaldoObjetivo).toFixed(2))
      : 0;
  const cobroParcialRestante =
    cobroMontoNum > 0 && cobroMontoNum < cobroSaldoObjetivo
      ? Number((cobroSaldoObjetivo - cobroMontoNum).toFixed(2))
      : 0;

  const handleConfirmCobro = async (e: FormEvent) => {
    e.preventDefault();
    if (!cobroTarget || cobroMontoNum <= 0) return;
    setSubmittingCobro(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const comprobanteTrim = cobroComprobante.trim() || undefined;
      const obsTrim = cobroObservaciones.trim() || undefined;
      let resp;
      if (cobroTarget.kind === 'PACK' && cobroTarget.pack) {
        resp = await reservasApi.registrarPagoPack(cobroTarget.pack.id, {
          medioPago: cobroMedio,
          monto: cobroMontoNum,
          comprobanteReferencia: comprobanteTrim,
          cuotaNumero: cobroCuotaNumero ? Number(cobroCuotaNumero) : undefined,
          observaciones: obsTrim,
        });
      } else if (cobroTarget.kind === 'TURNO' && cobroTarget.turno) {
        resp = await reservasApi.registrarPagoTurno(cobroTarget.turno.id, {
          medioPago: cobroMedio,
          monto: cobroMontoNum,
          comprobanteReferencia: comprobanteTrim,
          observaciones: obsTrim,
        });
      }
      setCobroTarget(null);
      if (resp && resp.excedenteSaldoFavor > 0) {
        setSuccessMsg(
          `Cobro registrado (${resp.comprobanteReferencia}). Excedente de ${formatArs(resp.excedenteSaldoFavor)} acreditado como saldo a favor del paciente.`,
        );
      } else {
        setSuccessMsg(
          `Cobro de ${formatArs(cobroMontoNum)} registrado correctamente.${resp?.resumenCuotaActual ? ` Estado pack: ${resp.resumenCuotaActual}.` : ''}`,
        );
      }
      await cargarTodo();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setSubmittingCobro(false);
    }
  };

  const openOtorgarPack = (cliente: { pacienteId: number; pacienteNombreCompleto: string }) => {
    const first = packsOfertaActivos[0] ?? null;
    setOtorgarPaciente(cliente);
    setOtorgarPackOfertaId(first ? String(first.id) : '');
    setOtorgarCuotas(first ? String(first.cantidadCuotasDefault) : '1');
    setErrorBanner(null);
  };

  const openBuscarPorDniModal = () => {
    setDniBusqueda('');
    setPacienteEncontradoDni(null);
    setDniError(null);
    setDniModalOpen(true);
  };

  const handleBuscarPacienteDni = async (e: FormEvent) => {
    e.preventDefault();
    const dniNorm = dniBusqueda.trim();
    if (!dniNorm) return;
    setBuscandoDni(true);
    setDniError(null);
    setPacienteEncontradoDni(null);
    try {
      const pac = await reservasApi.buscarPacientePorDni(dniNorm);
      setPacienteEncontradoDni(pac);
    } catch (err) {
      setDniError(formatApiError(err).message);
    } finally {
      setBuscandoDni(false);
    }
  };

  const selectedOfertaParaOtorgar = useMemo(
    () => packsOfertaActivos.find((p) => String(p.id) === otorgarPackOfertaId) ?? null,
    [packsOfertaActivos, otorgarPackOfertaId],
  );

  const handleConfirmOtorgarPack = async (e: FormEvent) => {
    e.preventDefault();
    if (!otorgarPaciente || !otorgarPackOfertaId) return;
    setSubmittingOtorgar(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const creado = await reservasApi.otorgarOAdquirirPack({
        packOfertaId: Number(otorgarPackOfertaId),
        pacienteId: otorgarPaciente.pacienteId,
        cantidadCuotas: otorgarCuotas ? Number(otorgarCuotas) : undefined,
      });
      setOtorgarPaciente(null);
      setSuccessMsg(
        `Pack "${creado.nombrePack}" otorgado a ${creado.pacienteNombreCompleto} en ${creado.cantidadCuotas} cuotas.`,
      );
      await cargarTodo();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setSubmittingOtorgar(false);
    }
  };

  const openCrearPackModal = () => {
    const firstServ = serviciosHabilitados[0] ?? null;
    setEditingPack(null);
    setPkServicioId(firstServ ? String(firstServ.id) : '');
    setPkNombre('');
    setPkDescripcion('');
    setPkSesiones('4');
    setPkPrecioTotal(firstServ ? String(Math.round(firstServ.costo * 3.4)) : '40000');
    setPkCuotas('4');
    setPkVigencia('90');
    setPackModalOpen(true);
  };

  const openEditarPackModal = (pack: PackOfertaDTO) => {
    setEditingPack(pack);
    setPkServicioId(String(pack.servicioId));
    setPkNombre(pack.nombre);
    setPkDescripcion(pack.descripcion ?? '');
    setPkSesiones(String(pack.cantidadSesiones));
    setPkPrecioTotal(String(pack.precioTotal));
    setPkCuotas(String(pack.cantidadCuotasDefault));
    setPkVigencia(pack.diasVigencia != null ? String(pack.diasVigencia) : '');
    setPackModalOpen(true);
  };

  const handleSavePackOferta = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingPack(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const payload = {
        profesionalId: profesional.id,
        servicioId: Number(pkServicioId),
        nombre: pkNombre.trim(),
        descripcion: pkDescripcion.trim() || undefined,
        cantidadSesiones: Number(pkSesiones),
        precioTotal: Number(pkPrecioTotal),
        cantidadCuotasDefault: Number(pkCuotas),
        diasVigencia: pkVigencia.trim() ? Number(pkVigencia) : null,
      };
      if (editingPack) {
        await catalogoApi.actualizarPack(editingPack.id, payload);
        setSuccessMsg('Oferta de pack actualizada correctamente.');
      } else {
        await catalogoApi.crearPack(payload);
        setSuccessMsg('Oferta de pack creada correctamente.');
      }
      setPackModalOpen(false);
      await cargarTodo();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setSubmittingPack(false);
    }
  };

  const handleToggleEstadoPack = async (pack: PackOfertaDTO) => {
    setErrorBanner(null);
    try {
      await catalogoApi.actualizarEstadoPack(pack.id, { activo: !pack.activo });
      await cargarTodo();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    }
  };

  const handleEliminarPack = async (pack: PackOfertaDTO) => {
    setErrorBanner(null);
    try {
      await catalogoApi.eliminarPack(pack.id);
      setSuccessMsg(`Pack "${pack.nombre}" eliminado.`);
      await cargarTodo();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    }
  };

  const openCrearCatModal = () => {
    setEditingCat(null);
    setCatNombre('');
    setCatDescuento('10');
    setCatDefault(false);
    setCatModalOpen(true);
  };

  const openEditarCatModal = (cat: CategoriaClienteResponseDTO) => {
    setEditingCat(cat);
    setCatNombre(cat.nombre);
    setCatDescuento(String(cat.porcentajeDescuento));
    setCatDefault(cat.esPorDefecto);
    setCatModalOpen(true);
  };

  const handleSaveCategoria = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingCat(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const payload = {
        profesionalId: profesional.id,
        nombre: catNombre.trim(),
        porcentajeDescuento: Number(catDescuento),
        esPorDefecto: catDefault,
        activo: true,
      };
      if (editingCat) {
        await reservasApi.actualizarCategoriaCliente(editingCat.id, payload);
        setSuccessMsg('Categoría de cliente actualizada.');
      } else {
        await reservasApi.crearCategoriaCliente(payload);
        setSuccessMsg('Nueva categoría de cliente creada.');
      }
      setCatModalOpen(false);
      await cargarTodo();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setSubmittingCat(false);
    }
  };

  const handleEliminarCat = async (cat: CategoriaClienteResponseDTO) => {
    setErrorBanner(null);
    try {
      await reservasApi.eliminarCategoriaCliente(cat.id);
      setSuccessMsg(`Categoría "${cat.nombre}" eliminada.`);
      await cargarTodo();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    }
  };

  if (loading && !resumen) {
    return (
      <Card>
        <div className="space-y-3 py-6">
          <div className="h-6 w-52 animate-pulse rounded-md bg-surface-card" />
          <div className="h-40 w-full animate-pulse rounded-md bg-surface-card" />
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {successMsg && (
        <AlertBanner variant="success" title="Operación realizada" onDismiss={() => setSuccessMsg(null)}>
          {successMsg}
        </AlertBanner>
      )}
      {errorBanner && (
        <AlertBanner variant="error" title={errorBanner.title} onDismiss={() => setErrorBanner(null)}>
          {errorBanner.message}
        </AlertBanner>
      )}

      {/* Resumen financiero base del profesional */}
      {resumen && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card variant="soft" padding="sm">
            <div className="flex items-center justify-between text-caption text-muted">
              <span>Total cobrado</span>
              <Banknote className="h-4 w-4 text-brand-accent" aria-hidden="true" />
            </div>
            <div className="font-mono-tabular text-display-sm mt-1 text-ink">
              {formatArs(resumen.totalCobrado)}
            </div>
            <div className="text-caption mt-1 text-muted">
              Efectivo: <span className="font-mono-tabular text-ink">{formatArs(resumen.totalCobradoEfectivo)}</span>
            </div>
          </Card>

          <Card variant="soft" padding="sm">
            <div className="flex items-center justify-between text-caption text-muted">
              <span>Saldo pendiente de cobro</span>
              <Wallet className="h-4 w-4 text-warning" aria-hidden="true" />
            </div>
            <div className="font-mono-tabular text-display-sm mt-1 text-warning-ink">
              {formatArs(resumen.saldoPendienteTotal)}
            </div>
            <div className="text-caption mt-1 text-muted">
              Atrasado:{' '}
              <span className="font-mono-tabular text-error-ink">
                {formatArs(resumen.saldoAtrasadoTotal)}
              </span>
            </div>
          </Card>

          <Card variant="soft" padding="sm">
            <div className="flex items-center justify-between text-caption text-muted">
              <span>Bonificado y Packs</span>
              <Tags className="h-4 w-4 text-brand-accent" aria-hidden="true" />
            </div>
            <div className="font-mono-tabular text-display-sm mt-1 text-ink">
              {formatArs(resumen.totalBonificadoCategorias + resumen.totalAhorroPacks)}
            </div>
            <div className="text-caption mt-1 text-muted">
              Saldo a favor emitido:{' '}
              <span className="font-mono-tabular text-ink">
                {formatArs(resumen.saldoFavorVigenteClientes)}
              </span>
            </div>
          </Card>

          <Card variant="soft" padding="sm">
            <div className="flex items-center justify-between text-caption text-muted">
              <span>Sesiones prestadas</span>
              <Layers className="h-4 w-4 text-brand-accent" aria-hidden="true" />
            </div>
            <div className="font-mono-tabular text-display-sm mt-1 text-ink">
              {resumen.sesionesAtendidas}
            </div>
            <div className="text-caption mt-1 text-muted">
              {resumen.turnosSueltosAtendidos}{' '}
              {resumen.turnosSueltosAtendidos === 1 ? 'turno' : 'turnos'} ·{' '}
              {resumen.sesionesPackAtendidas} en pack · {resumen.packsActivos}{' '}
              {resumen.packsActivos === 1 ? 'pack activo' : 'packs activos'}
            </div>
          </Card>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <NavPillGroup<SubTab>
          ariaLabel="Secciones de clientes, packs y categorías"
          value={subTab}
          onChange={setSubTab}
          items={[
            {
              id: 'cuentas',
              label: 'Cuenta Corriente y Clientes',
              count: cuentas.length,
              icon: <Users className="h-3.5 w-3.5" />,
            },
            {
              id: 'packs',
              label: 'Ofertas de Packs',
              count: packsOferta.length,
              icon: <PackagePlus className="h-3.5 w-3.5" />,
            },
            {
              id: 'categorias',
              label: 'Categorías de Clientes',
              count: categorias.length,
              icon: <Tags className="h-3.5 w-3.5" />,
            },
          ]}
        />
        <Button variant="secondary" size="sm" onClick={() => void cargarTodo()}>
          Actualizar
        </Button>
      </div>

      {/* SUB-TAB 1: CUENTA CORRIENTE Y CLIENTES */}
      {subTab === 'cuentas' && (
        <div className="space-y-4">
          <Card padding="sm">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
              <div className="md:col-span-6">
                <Input
                  label="Buscar cliente"
                  placeholder="Nombre, DNI, email o categoría..."
                  leftIcon={<Search className="h-4 w-4" />}
                  value={searchCliente}
                  onChange={(e) => setSearchCliente(e.target.value)}
                />
              </div>
              <div className="md:col-span-6 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  {(['TODOS', 'ATRASADO', 'AL_DIA', 'ADELANTADO'] as const).map((est) => (
                    <Button
                      key={est}
                      variant={estadoFilter === est ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setEstadoFilter(est)}
                    >
                      {est === 'TODOS'
                        ? `Todos (${cuentas.length})`
                        : est === 'ATRASADO'
                          ? `Atrasados (${resumen?.pacientesAtrasados ?? 0})`
                          : est === 'AL_DIA'
                            ? `Al día (${resumen?.pacientesAlDia ?? 0})`
                            : `Adelantados (${resumen?.pacientesAdelantados ?? 0})`}
                    </Button>
                  ))}
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={packsOfertaActivos.length === 0}
                  leftIcon={<PackagePlus className="h-3.5 w-3.5" />}
                  onClick={openBuscarPorDniModal}
                >
                  Otorgar pack por DNI
                </Button>
              </div>
            </div>
          </Card>

          {cuentasFiltradas.length === 0 ? (
            <Card>
              <p className="text-body-sm text-muted">
                No se encontraron clientes para los filtros aplicados.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {cuentasFiltradas.map((c) => (
                <Card key={c.pacienteId}>
                  <div className="space-y-4">
                    {/* Cabecera cliente */}
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline-soft pb-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={c.pacienteNombreCompleto} size="lg" />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-title-md text-ink">{c.pacienteNombreCompleto}</h3>
                            <FinancialStatusBadge estado={c.estadoCuenta} />
                            {c.saldoFavor > 0 && (
                              <Badge variant="accent">
                                Saldo a favor: {formatArs(c.saldoFavor)}
                              </Badge>
                            )}
                          </div>
                          <div className="text-caption mt-1 text-muted">
                            DNI <span className="font-mono-tabular">{c.dni}</span> ·{' '}
                            <span className="font-mono-tabular">{c.telefonoWhatsapp}</span> · {c.email}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-end gap-3">
                        <Select
                          label="Categoría (Descuento)"
                          value={c.categoriaId != null ? String(c.categoriaId) : ''}
                          onChange={(e) => void handleCambioCategoria(c.pacienteId, e.target.value)}
                          options={categoriasActivas.map((cat) => ({
                            value: String(cat.id),
                            label: `${cat.nombre} (${cat.porcentajeDescuento}% dto.)`,
                          }))}
                          containerClassName="min-w-[210px]"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={packsOfertaActivos.length === 0}
                          leftIcon={<PackagePlus className="h-3.5 w-3.5" />}
                          onClick={() => openOtorgarPack(c)}
                        >
                          Otorgar pack
                        </Button>
                      </div>
                    </div>

                    {/* Totales de deuda con este profesional */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-lg bg-surface-soft px-4 py-2.5">
                        <div className="text-caption text-muted">Saldo pendiente total</div>
                        <div className="font-mono-tabular text-title-sm text-ink">
                          {formatArs(c.saldoPendienteTotal)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-surface-soft px-4 py-2.5">
                        <div className="text-caption text-muted">Saldo atrasado exigible</div>
                        <div
                          className={`font-mono-tabular text-title-sm ${c.saldoAtrasado > 0 ? 'text-error-ink' : 'text-ink'}`}
                        >
                          {formatArs(c.saldoAtrasado)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-surface-soft px-4 py-2.5">
                        <div className="text-caption text-muted">Saldo a favor con vos</div>
                        <div className="font-mono-tabular text-title-sm text-brand-accent">
                          {formatArs(c.saldoFavor)}
                        </div>
                      </div>
                    </div>

                    {/* Packs activos / históricos con progreso por cuota */}
                    {c.packs.length > 0 && (
                      <div className="space-y-3">
                        <div className="text-body-sm font-semibold text-ink">
                          Packs de sesiones y trazabilidad de cuotas
                        </div>
                        {c.packs.map((pk) => (
                          <div
                            key={pk.id}
                            className="rounded-lg border border-hairline bg-canvas p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-ink">{pk.nombrePack}</span>
                                  <FinancialStatusBadge estado={pk.estadoFinanciero} />
                                  <Badge variant="neutral">
                                    Sesiones: {pk.sesionesConsumidas}/{pk.cantidadSesionesTotal} (asistidas:{' '}
                                    {pk.sesionesEjecutadas})
                                  </Badge>
                                </div>
                                <div className="text-body-sm mt-1 font-medium text-brand-accent">
                                  Va por: {pk.resumenCuotaActual}
                                </div>
                                <div className="text-caption mt-0.5 text-muted">
                                  Pagado:{' '}
                                  <span className="font-mono-tabular text-ink">
                                    {formatArs(pk.montoPagado)}
                                  </span>{' '}
                                  de{' '}
                                  <span className="font-mono-tabular text-ink">
                                    {formatArs(pk.precioTotal)}
                                  </span>{' '}
                                  · Pendiente:{' '}
                                  <span className="font-mono-tabular text-ink">
                                    {formatArs(pk.saldoPendiente)}
                                  </span>
                                </div>
                              </div>
                              {pk.saldoPendiente > 0 && pk.estado !== 'CANCELADO' && (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  leftIcon={<Banknote className="h-3.5 w-3.5" />}
                                  onClick={() => openCobroPack(c, pk)}
                                >
                                  Cobrar cuota
                                </Button>
                              )}
                            </div>

                            {/* Detalle cuota por cuota */}
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                              {pk.cuotas.map((q) => (
                                <div
                                  key={q.id}
                                  className={`rounded-md border px-3 py-2 text-caption ${
                                    q.numeroCuota === pk.cuotaActualNumero && pk.saldoPendiente > 0
                                      ? 'border-brand-accent-border bg-brand-accent-soft'
                                      : 'border-hairline-soft bg-surface-soft'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-ink">
                                      Cuota {q.numeroCuota}/{pk.cantidadCuotas}
                                    </span>
                                    <CuotaStatusBadge estado={q.estado} />
                                  </div>
                                  <div className="font-mono-tabular mt-1 text-ink">
                                    {formatArs(q.montoPagado)} / {formatArs(q.montoEsperado)}
                                  </div>
                                  {q.ultimoTurnoId != null && (
                                    <div className="mt-0.5 text-muted">
                                      Imputado en turno #{q.ultimoTurnoId}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Turnos con saldo pendiente */}
                    {c.turnosConSaldo.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-body-sm font-semibold text-ink">
                          Turnos con saldo pendiente
                        </div>
                        <div className="space-y-2">
                          {c.turnosConSaldo.map((t) => (
                            <div
                              key={t.id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hairline px-4 py-2.5 text-body-sm"
                            >
                              <div>
                                <div className="font-medium text-ink">
                                  Turno #{t.id} · {t.fecha} ({servMap.get(t.servicioId)?.nombre ?? 'Consulta'})
                                </div>
                                <div className="text-caption text-muted">
                                  Estado: {t.estado} · Acordado{' '}
                                  <span className="font-mono-tabular">{formatArs(t.costoAcordado)}</span> ·
                                  Abonado{' '}
                                  <span className="font-mono-tabular">{formatArs(t.montoPagado)}</span> ·
                                  Saldo{' '}
                                  <span className="font-mono-tabular font-semibold text-warning-ink">
                                    {formatArs(t.saldoPendiente)}
                                  </span>
                                </div>
                              </div>
                              <Button
                                variant="primary"
                                size="sm"
                                leftIcon={<Banknote className="h-3.5 w-3.5" />}
                                onClick={() => openCobroTurno(c, t)}
                              >
                                Cobrar saldo
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: OFERTAS DE PACKS */}
      {subTab === 'packs' && (
        <Card
          title="Mis ofertas de packs de sesiones"
          subtitle="Configurá precios promocionales por cantidad de sesiones y cuotas sugeridas."
          action={
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              disabled={serviciosHabilitados.length === 0}
              onClick={openCrearPackModal}
            >
              Nuevo pack
            </Button>
          }
        >
          {packsOferta.length === 0 ? (
            <p className="text-body-sm text-muted">
              Todavía no creaste packs de sesiones. Creá uno para ofrecer descuentos por paquete.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {packsOferta.map((pk) => {
                const listaTotal = pk.precioListaUnitario * pk.cantidadSesiones;
                const ahorro = Math.max(0, listaTotal - pk.precioTotal);
                const porSesion = pk.cantidadSesiones > 0 ? pk.precioTotal / pk.cantidadSesiones : 0;
                return (
                  <div
                    key={pk.id}
                    className="flex flex-col justify-between rounded-lg border border-hairline bg-canvas p-4 space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-ink">{pk.nombre}</div>
                        <Badge variant={pk.activo ? 'accent' : 'neutral'}>
                          {pk.activo ? 'Activo' : 'Pausado'}
                        </Badge>
                      </div>
                      <div className="text-caption text-muted">{pk.servicioNombre}</div>
                      {pk.descripcion && <p className="text-body-sm text-body">{pk.descripcion}</p>}
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-body-sm">
                        <span className="font-mono-tabular font-semibold text-ink">
                          {formatArs(pk.precioTotal)}
                        </span>
                        <span className="text-caption text-muted">
                          ({pk.cantidadSesiones} sesiones · {formatArs(porSesion)} c/u ·{' '}
                          {pk.cantidadCuotasDefault} cuotas)
                        </span>
                      </div>
                      {ahorro > 0 && (
                        <div className="text-caption text-success-ink">
                          Ahorro vs lista ({formatArs(listaTotal)}): {formatArs(ahorro)}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap justify-end gap-2 border-t border-hairline-soft pt-3">
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                        onClick={() => openEditarPackModal(pk)}
                      >
                        Editar
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleToggleEstadoPack(pk)}
                      >
                        {pk.activo ? 'Pausar' : 'Activar'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => void handleEliminarPack(pk)}
                      >
                        Eliminar
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* SUB-TAB 3: CATEGORÍAS DE CLIENTES */}
      {subTab === 'categorias' && (
        <Card
          title="Categorías de clientes y descuentos"
          subtitle="Diferenciá tarifas para clientes esporádicos, habituales o VIP en sus turnos."
          action={
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={openCrearCatModal}
            >
              Nueva categoría
            </Button>
          }
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {categorias.map((cat) => (
              <div
                key={cat.id}
                className="flex flex-col justify-between rounded-lg border border-hairline bg-canvas p-4 space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{cat.nombre}</span>
                    {cat.esPorDefecto && <Badge variant="accent">Por defecto</Badge>}
                  </div>
                  <div className="font-mono-tabular text-display-sm mt-2 text-brand-accent">
                    {cat.porcentajeDescuento}% dto.
                  </div>
                  <p className="text-caption mt-1 text-muted">
                    {cat.esPorDefecto
                      ? 'Se aplica automáticamente a todo paciente nuevo sin categoría.'
                      : 'Aplicable a turnos (no acumulable con packs).'}
                  </p>
                </div>
                <div className="flex justify-end gap-2 border-t border-hairline-soft pt-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => openEditarCatModal(cat)}
                  >
                    Editar
                  </Button>
                  {!cat.esPorDefecto && (
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      onClick={() => void handleEliminarCat(cat)}
                    >
                      Eliminar
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* MODAL COBRO (EFECTIVO PRIORITARIO + PARCIAL + SOBREPAGO -> SALDO A FAVOR) */}
      <Modal
        open={Boolean(cobroTarget)}
        onClose={() => setCobroTarget(null)}
        title={
          cobroTarget?.kind === 'PACK'
            ? `Cobrar pack · ${cobroTarget.pack?.nombrePack}`
            : `Cobrar saldo · Turno #${cobroTarget?.turno?.id ?? ''}`
        }
        description={
          cobroTarget
            ? `Paciente: ${cobroTarget.cliente.pacienteNombreCompleto} · Saldo pendiente: ${formatArs(cobroSaldoObjetivo)}`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setCobroTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              loading={submittingCobro}
              disabled={cobroMontoNum <= 0}
              onClick={(e) => void handleConfirmCobro(e as unknown as FormEvent)}
            >
              Confirmar cobro
            </Button>
          </>
        }
      >
        {cobroTarget && (
          <form onSubmit={(e) => void handleConfirmCobro(e)} className="space-y-4">
            {(cobroTarget.kind === 'PACK'
              ? cobroTarget.pack?.medioPagoPreferido
              : cobroTarget.turno?.medioPagoPreferido) && (
              <div className="text-caption text-muted">
                Preferencia elegida por el paciente:{' '}
                <span className="font-medium text-ink">
                  {(cobroTarget.kind === 'PACK'
                    ? cobroTarget.pack?.medioPagoPreferido
                    : cobroTarget.turno?.medioPagoPreferido) === 'EFECTIVO'
                    ? 'Efectivo'
                    : (cobroTarget.kind === 'PACK'
                        ? cobroTarget.pack?.medioPagoPreferido
                        : cobroTarget.turno?.medioPagoPreferido) === 'MERCADOPAGO_QR'
                      ? 'Mercado Pago / QR'
                      : (cobroTarget.kind === 'PACK'
                          ? cobroTarget.pack?.medioPagoPreferido
                          : cobroTarget.turno?.medioPagoPreferido)}
                </span>
              </div>
            )}
            <Select
              label="Medio de pago"
              value={cobroMedio}
              onChange={(e) => setCobroMedio(e.target.value)}
              options={[
                { value: 'EFECTIVO', label: 'Efectivo' },
                { value: 'TRANSFERENCIA', label: 'Transferencia Bancaria' },
                { value: 'MERCADOPAGO_QR', label: 'Mercado Pago / QR' },
                { value: 'TARJETA_DEBITO', label: 'Tarjeta de Débito' },
                ...(cobroTarget.cliente.saldoFavor > 0
                  ? [
                      {
                        value: 'SALDO_FAVOR',
                        label: `Saldo a favor (${formatArs(cobroTarget.cliente.saldoFavor)} disponible)`,
                      },
                    ]
                  : []),
              ]}
            />

            {cobroTarget.kind === 'PACK' && cobroTarget.pack && (
              <Select
                label="Imputar a cuota"
                value={cobroCuotaNumero}
                onChange={(e) => setCobroCuotaNumero(e.target.value)}
                options={[
                  {
                    value: '',
                    label: `Automático en orden (${cobroTarget.pack.resumenCuotaActual})`,
                  },
                  ...cobroTarget.pack.cuotas
                    .filter((q) => q.saldoPendiente > 0)
                    .map((q) => ({
                      value: String(q.numeroCuota),
                      label: `Cuota ${q.numeroCuota} · faltan ${formatArs(q.saldoPendiente)}`,
                    })),
                ]}
              />
            )}

            <Input
              label="Monto recibido ($)"
              type="number"
              step="0.01"
              min="0.01"
              mono
              required
              value={cobroMonto}
              onChange={(e) => setCobroMonto(e.target.value)}
              helperText="Podés cobrar menos (pago parcial), el saldo exacto, o más para dejar saldo a favor."
            />

            {cobroTarget.kind === 'PACK' && cobroTarget.pack && (
              <div className="flex flex-wrap gap-2">
                {(() => {
                  const cuotaAct = cobroTarget.pack.cuotas.find(
                    (q) => q.numeroCuota === cobroTarget.pack?.cuotaActualNumero,
                  );
                  return cuotaAct && cuotaAct.saldoPendiente > 0 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setCobroMonto(String(cuotaAct.saldoPendiente))}
                    >
                      Usar cuota {cuotaAct.numeroCuota} ({formatArs(cuotaAct.saldoPendiente)})
                    </Button>
                  ) : null;
                })()}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setCobroMonto(String(cobroSaldoObjetivo))}
                >
                  Saldar pack completo ({formatArs(cobroSaldoObjetivo)})
                </Button>
              </div>
            )}

            {cobroExcedente > 0 && (
              <AlertBanner variant="info" title="Generará saldo a favor">
                Se imputarán {formatArs(cobroSaldoObjetivo)} para saldar la deuda y{' '}
                <strong>{formatArs(cobroExcedente)}</strong> quedarán como saldo a favor del paciente con vos.
              </AlertBanner>
            )}

            {cobroParcialRestante > 0 && (
              <AlertBanner variant="warning" title="Pago parcial">
                Quedará un saldo pendiente de <strong>{formatArs(cobroParcialRestante)}</strong>.
              </AlertBanner>
            )}

            <Input
              label="Número de comprobante"
              mono
              placeholder={
                cobroMedio === 'EFECTIVO' || cobroMedio === 'SALDO_FAVOR'
                  ? 'Opcional (se autogenera comprobante)'
                  : 'Ej. MP-2026-001'
              }
              value={cobroComprobante}
              onChange={(e) => setCobroComprobante(e.target.value)}
            />

            <Input
              label="Observaciones"
              placeholder="Ej. Abona en efectivo al cierre de consulta..."
              value={cobroObservaciones}
              onChange={(e) => setCobroObservaciones(e.target.value)}
            />
          </form>
        )}
      </Modal>

      {/* MODAL OTORGAR PACK A PACIENTE */}
      <Modal
        open={Boolean(otorgarPaciente)}
        onClose={() => setOtorgarPaciente(null)}
        title={`Otorgar pack a ${otorgarPaciente?.pacienteNombreCompleto ?? ''}`}
        description="El paciente podrá reservar sesiones consumiendo este pack y abonar según el plan de cuotas."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOtorgarPaciente(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              loading={submittingOtorgar}
              disabled={!otorgarPackOfertaId}
              onClick={(e) => void handleConfirmOtorgarPack(e as unknown as FormEvent)}
            >
              Otorgar pack
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleConfirmOtorgarPack(e)} className="space-y-4">
          <Select
            label="Oferta de pack"
            value={otorgarPackOfertaId}
            onChange={(e) => {
              const id = e.target.value;
              setOtorgarPackOfertaId(id);
              const found = packsOfertaActivos.find((p) => String(p.id) === id);
              if (found) setOtorgarCuotas(String(found.cantidadCuotasDefault));
            }}
            options={packsOfertaActivos.map((p) => ({
              value: String(p.id),
              label: `${p.nombre} · ${p.cantidadSesiones} ses. · ${formatArs(p.precioTotal)}`,
            }))}
          />
          {selectedOfertaParaOtorgar && (
            <Input
              label={`Cantidad de cuotas (1 a ${selectedOfertaParaOtorgar.cantidadSesiones})`}
              type="number"
              min="1"
              max={selectedOfertaParaOtorgar.cantidadSesiones}
              mono
              required
              value={otorgarCuotas}
              onChange={(e) => setOtorgarCuotas(e.target.value)}
              helperText={`Cuota estimada: ${formatArs(
                selectedOfertaParaOtorgar.precioTotal / Math.max(1, Number(otorgarCuotas) || 1),
              )}`}
            />
          )}
        </form>
      </Modal>

      {/* MODAL CREAR / EDITAR OFERTA PACK */}
      <Modal
        open={packModalOpen}
        onClose={() => setPackModalOpen(false)}
        title={editingPack ? 'Editar oferta de pack' : 'Nueva oferta de pack'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPackModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              loading={submittingPack}
              onClick={(e) => void handleSavePackOferta(e as unknown as FormEvent)}
            >
              Guardar pack
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSavePackOferta(e)} className="space-y-4">
          <Select
            label="Prestación médica"
            value={pkServicioId}
            onChange={(e) => setPkServicioId(e.target.value)}
            options={serviciosHabilitados.map((s) => ({
              value: String(s.id),
              label: `${s.nombre} (lista ${formatArs(s.costo)})`,
            }))}
          />
          <Input
            label="Nombre del pack"
            required
            placeholder="Ej. Pack 4 Sesiones Cardiología"
            value={pkNombre}
            onChange={(e) => setPkNombre(e.target.value)}
          />
          <Input
            label="Descripción"
            placeholder="Detalle comercial para pacientes..."
            value={pkDescripcion}
            onChange={(e) => setPkDescripcion(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Cantidad de sesiones"
              type="number"
              min="2"
              mono
              required
              value={pkSesiones}
              onChange={(e) => setPkSesiones(e.target.value)}
            />
            <Input
              label="Precio especial total ($)"
              type="number"
              step="0.01"
              min="0"
              mono
              required
              value={pkPrecioTotal}
              onChange={(e) => setPkPrecioTotal(e.target.value)}
            />
            <Input
              label="Cuotas sugeridas"
              type="number"
              min="1"
              max={pkSesiones || undefined}
              mono
              required
              value={pkCuotas}
              onChange={(e) => setPkCuotas(e.target.value)}
            />
            <Input
              label="Vigencia (días)"
              type="number"
              min="1"
              mono
              placeholder="Ej. 90"
              value={pkVigencia}
              onChange={(e) => setPkVigencia(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* MODAL CREAR / EDITAR CATEGORÍA CLIENTE */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? 'Editar categoría de cliente' : 'Nueva categoría de cliente'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCatModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              loading={submittingCat}
              onClick={(e) => void handleSaveCategoria(e as unknown as FormEvent)}
            >
              Guardar categoría
            </Button>
          </>
        }
      >
        <form onSubmit={(e) => void handleSaveCategoria(e)} className="space-y-4">
          <Input
            label="Nombre de la categoría"
            required
            placeholder="Ej. Habitual, VIP, Obra Social..."
            value={catNombre}
            onChange={(e) => setCatNombre(e.target.value)}
          />
          <Input
            label="Porcentaje de descuento (%)"
            type="number"
            step="0.01"
            min="0"
            max="100"
            mono
            required
            value={catDescuento}
            onChange={(e) => setCatDescuento(e.target.value)}
          />
          <label className="flex items-center gap-2.5 text-body-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={catDefault}
              onChange={(e) => setCatDefault(e.target.checked)}
              className="h-4 w-4 rounded border-hairline accent-brand-accent"
            />
            <span>Definir como categoría por defecto para pacientes nuevos</span>
          </label>
        </form>
      </Modal>

      {/* MODAL BUSCAR PACIENTE POR DNI PARA OTORGAR PACK */}
      <Modal
        open={dniModalOpen}
        onClose={() => setDniModalOpen(false)}
        title="Buscar paciente por DNI"
        description="Buscá un paciente puntual por su DNI exacto para otorgarle un pack de sesiones."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDniModalOpen(false)}>
              Cancelar
            </Button>
            {pacienteEncontradoDni && (
              <Button
                variant="primary"
                onClick={() => {
                  const pac = pacienteEncontradoDni;
                  setDniModalOpen(false);
                  openOtorgarPack({
                    pacienteId: pac.id,
                    pacienteNombreCompleto: `${pac.nombre} ${pac.apellido}`.trim(),
                  });
                }}
              >
                Continuar y otorgar pack
              </Button>
            )}
          </>
        }
      >
        <form onSubmit={(e) => void handleBuscarPacienteDni(e)} className="space-y-4">
          <div className="flex items-end gap-2">
            <Input
              label="DNI exacto del paciente"
              mono
              required
              containerClassName="flex-1"
              placeholder="Ej. 40111222"
              value={dniBusqueda}
              onChange={(e) => setDniBusqueda(e.target.value)}
            />
            <Button type="submit" variant="primary" loading={buscandoDni}>
              Buscar
            </Button>
          </div>
          {dniError && (
            <AlertBanner variant="warning" title="Sin resultados">
              {dniError}
            </AlertBanner>
          )}
          {pacienteEncontradoDni && (
            <div className="rounded-lg border border-brand-accent-border bg-brand-accent-soft p-3.5 text-body-sm">
              <div className="font-semibold text-ink">
                {pacienteEncontradoDni.nombre} {pacienteEncontradoDni.apellido}
              </div>
              <div className="text-caption mt-0.5 text-muted">
                DNI {pacienteEncontradoDni.dni} · {pacienteEncontradoDni.email}
              </div>
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
