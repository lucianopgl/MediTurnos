import { Banknote, PackagePlus, ShoppingBag, Wallet } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import { CuotaStatusBadge, FinancialStatusBadge } from '@/components/booking';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
} from '@/components/ui';
import { formatArs } from '@/lib/scheduleUtils';
import type {
  CuentaCorrienteClienteDTO,
  MiCuentaPacienteDTO,
  PackOfertaDTO,
  PackPacienteResponseDTO,
  ServicioResponseDTO,
  TurnoResponseDTO,
} from '@/types/api';

interface PagoTarget {
  kind: 'PACK' | 'TURNO';
  cuenta: CuentaCorrienteClienteDTO;
  pack?: PackPacienteResponseDTO;
  turno?: TurnoResponseDTO;
}

export function PacientePacksCuentaView({
  onGoToReservar,
}: {
  onGoToReservar?: () => void;
}) {
  const [miCuenta, setMiCuenta] = useState<MiCuentaPacienteDTO | null>(null);
  const [packsDisponibles, setPacksDisponibles] = useState<PackOfertaDTO[]>([]);
  const [servicios, setServicios] = useState<ServicioResponseDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal Adquirir Pack
  const [ofertaSeleccionada, setOfertaSeleccionada] = useState<PackOfertaDTO | null>(null);
  const [cuotasElegidas, setCuotasElegidas] = useState('4');
  const [adquiriendo, setAdquiriendo] = useState(false);

  // Modal Pago / Adelanto
  const [pagoTarget, setPagoTarget] = useState<PagoTarget | null>(null);
  const [medioPago, setMedioPago] = useState('EFECTIVO');
  const [monto, setMonto] = useState('');
  const [cuotaNumero, setCuotaNumero] = useState('');
  const [comprobante, setComprobante] = useState('');
  const [pagando, setPagando] = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [cuentaD, ofertasD, servsD] = await Promise.all([
        reservasApi.obtenerMiCuentaPaciente(),
        catalogoApi.listarPacks({ activo: true }),
        catalogoApi.listarServicios({ activo: true }),
      ]);
      setMiCuenta(cuentaD);
      setPacksDisponibles(ofertasD);
      setServicios(servsD);
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const servMap = useMemo(() => new Map(servicios.map((s) => [s.id, s])), [servicios]);

  const openAdquirirModal = (oferta: PackOfertaDTO) => {
    setOfertaSeleccionada(oferta);
    setCuotasElegidas(String(oferta.cantidadCuotasDefault));
    setErrorBanner(null);
  };

  const handleAdquirirPack = async (e: FormEvent) => {
    e.preventDefault();
    if (!ofertaSeleccionada) return;
    setAdquiriendo(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const creado = await reservasApi.otorgarOAdquirirPack({
        packOfertaId: ofertaSeleccionada.id,
        cantidadCuotas: cuotasElegidas ? Number(cuotasElegidas) : undefined,
      });
      setOfertaSeleccionada(null);
      setSuccessMsg(
        `¡Pack "${creado.nombrePack}" adquirido en ${creado.cantidadCuotas} cuotas! Ya podés reservar tus ${creado.cantidadSesionesTotal} sesiones.`,
      );
      await cargar();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setAdquiriendo(false);
    }
  };

  const openPagoPack = (cuenta: CuentaCorrienteClienteDTO, pack: PackPacienteResponseDTO) => {
    const cuotaAct = pack.cuotas.find((q) => q.numeroCuota === pack.cuotaActualNumero);
    const defaultMonto =
      cuotaAct && cuotaAct.saldoPendiente > 0 ? cuotaAct.saldoPendiente : pack.saldoPendiente;
    setPagoTarget({ kind: 'PACK', cuenta, pack });
    setMedioPago('EFECTIVO');
    setMonto(String(defaultMonto));
    setCuotaNumero('');
    setComprobante('');
    setErrorBanner(null);
  };

  const openPagoTurno = (cuenta: CuentaCorrienteClienteDTO, turno: TurnoResponseDTO) => {
    setPagoTarget({ kind: 'TURNO', cuenta, turno });
    setMedioPago('EFECTIVO');
    setMonto(String(turno.saldoPendiente));
    setCuotaNumero('');
    setComprobante('');
    setErrorBanner(null);
  };

  const saldoObjetivo = useMemo(() => {
    if (!pagoTarget) return 0;
    return pagoTarget.kind === 'PACK'
      ? (pagoTarget.pack?.saldoPendiente ?? 0)
      : (pagoTarget.turno?.saldoPendiente ?? 0);
  }, [pagoTarget]);

  const montoNum = Number(monto) || 0;
  const excedenteFavor =
    medioPago !== 'SALDO_FAVOR' && montoNum > saldoObjetivo
      ? Number((montoNum - saldoObjetivo).toFixed(2))
      : 0;

  const handleConfirmPago = async (e: FormEvent) => {
    e.preventDefault();
    if (!pagoTarget || montoNum <= 0) return;
    setPagando(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const compTrim = comprobante.trim() || undefined;
      let resp;
      if (pagoTarget.kind === 'PACK' && pagoTarget.pack) {
        resp = await reservasApi.registrarPagoPack(pagoTarget.pack.id, {
          medioPago,
          monto: montoNum,
          comprobanteReferencia: compTrim,
          cuotaNumero: cuotaNumero ? Number(cuotaNumero) : undefined,
        });
      } else if (pagoTarget.kind === 'TURNO' && pagoTarget.turno) {
        resp = await reservasApi.registrarPagoTurno(pagoTarget.turno.id, {
          medioPago,
          monto: montoNum,
          comprobanteReferencia: compTrim,
        });
      }
      setPagoTarget(null);
      if (resp && resp.excedenteSaldoFavor > 0) {
        setSuccessMsg(
          `Pago registrado (${resp.comprobanteReferencia}). Tu excedente de ${formatArs(resp.excedenteSaldoFavor)} quedó guardado como saldo a favor con este profesional.`,
        );
      } else {
        setSuccessMsg(`Pago de ${formatArs(montoNum)} registrado correctamente.`);
      }
      await cargar();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setPagando(false);
    }
  };

  if (loading && !miCuenta) {
    return (
      <Card>
        <div className="space-y-3 py-6">
          <div className="h-6 w-52 animate-pulse rounded-md bg-surface-card" />
          <div className="h-44 w-full animate-pulse rounded-md bg-surface-card" />
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {successMsg && (
        <AlertBanner variant="success" title="Operación confirmada" onDismiss={() => setSuccessMsg(null)}>
          {successMsg}
        </AlertBanner>
      )}
      {errorBanner && (
        <AlertBanner variant="error" title={errorBanner.title} onDismiss={() => setErrorBanner(null)}>
          {errorBanner.message}
        </AlertBanner>
      )}

      {/* KPIs Consolidados del Paciente */}
      {miCuenta && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card variant="soft" padding="sm">
            <div className="flex items-center justify-between text-caption text-muted">
              <span>Saldo pendiente total</span>
              <Wallet className="h-4 w-4 text-ink" aria-hidden="true" />
            </div>
            <div className="font-mono-tabular text-display-sm mt-1 text-ink">
              {formatArs(miCuenta.saldoPendienteTotalGeneral)}
            </div>
          </Card>

          <Card variant="soft" padding="sm">
            <div className="flex items-center justify-between text-caption text-muted">
              <span>Saldo atrasado</span>
              <Banknote className="h-4 w-4 text-error" aria-hidden="true" />
            </div>
            <div
              className={`font-mono-tabular text-display-sm mt-1 ${
                miCuenta.saldoAtrasadoTotalGeneral > 0 ? 'text-error-ink' : 'text-success-ink'
              }`}
            >
              {formatArs(miCuenta.saldoAtrasadoTotalGeneral)}
            </div>
          </Card>

          <Card variant="soft" padding="sm">
            <div className="flex items-center justify-between text-caption text-muted">
              <span>Saldo a favor acumulado</span>
              <PackagePlus className="h-4 w-4 text-brand-accent" aria-hidden="true" />
            </div>
            <div className="font-mono-tabular text-display-sm mt-1 text-brand-accent">
              {formatArs(miCuenta.saldoFavorTotalGeneral)}
            </div>
          </Card>
        </div>
      )}

      {/* Desglose estrictamente aislado por profesional */}
      <div className="space-y-4">
        <div>
          <h2 className="text-title-lg text-ink">Tu estado por profesional</h2>
          <p className="text-body-sm text-muted">
            Cada profesional lleva una cuenta corriente, categoría de descuento, saldo a favor y plan de
            cuotas independiente.
          </p>
        </div>

        {!miCuenta || miCuenta.cuentasPorProfesional.length === 0 ? (
          <Card>
            <p className="text-body-sm text-muted">
              Todavía no tenés packs, descuentos o movimientos registrados con profesionales.
            </p>
          </Card>
        ) : (
          miCuenta.cuentasPorProfesional.map((cta) => (
            <Card key={cta.profesionalId}>
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline-soft pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-title-md text-ink">{cta.profesionalNombreCompleto}</h3>
                      <FinancialStatusBadge estado={cta.estadoCuenta} />
                      <Badge variant="neutral">
                        Categoría: {cta.categoriaNombre}
                        {cta.porcentajeDescuento > 0 ? ` (${cta.porcentajeDescuento}% dto.)` : ''}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 text-body-sm">
                    <div>
                      <span className="text-muted">Pendiente: </span>
                      <span className="font-mono-tabular font-semibold text-ink">
                        {formatArs(cta.saldoPendienteTotal)}
                      </span>
                    </div>
                    {cta.saldoAtrasado > 0 && (
                      <div>
                        <span className="text-error-ink">Atrasado: </span>
                        <span className="font-mono-tabular font-semibold text-error-ink">
                          {formatArs(cta.saldoAtrasado)}
                        </span>
                      </div>
                    )}
                    {cta.saldoFavor > 0 && (
                      <div>
                        <span className="text-brand-accent">A tu favor: </span>
                        <span className="font-mono-tabular font-semibold text-brand-accent">
                          {formatArs(cta.saldoFavor)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {cta.packs.map((pk) => (
                  <div
                    key={pk.id}
                    className="rounded-lg border border-hairline bg-canvas p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink">{pk.nombrePack}</span>
                          <FinancialStatusBadge estado={pk.estadoFinanciero} />
                          <Badge variant="accent">
                            Disponibles: {pk.sesionesRestantes} de {pk.cantidadSesionesTotal} sesiones
                          </Badge>
                        </div>
                        <div className="text-body-sm mt-1 font-medium text-brand-accent">
                          {pk.resumenCuotaActual}
                        </div>
                        <div className="text-caption mt-0.5 text-muted">
                          Abonado: <span className="font-mono-tabular text-ink">{formatArs(pk.montoPagado)}</span>{' '}
                          / <span className="font-mono-tabular text-ink">{formatArs(pk.precioTotal)}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {pk.sesionesRestantes > 0 && onGoToReservar && (
                          <Button variant="secondary" size="sm" onClick={onGoToReservar}>
                            Reservar sesión
                          </Button>
                        )}
                        {pk.saldoPendiente > 0 && pk.estado !== 'CANCELADO' && (
                          <Button
                            variant="primary"
                            size="sm"
                            leftIcon={<Banknote className="h-3.5 w-3.5" />}
                            onClick={() => openPagoPack(cta, pk)}
                          >
                            Pagar / Adelantar
                          </Button>
                        )}
                      </div>
                    </div>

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
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {cta.turnosConSaldo.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-body-sm font-semibold text-ink">Turnos con saldo pendiente</div>
                    {cta.turnosConSaldo.map((t) => (
                      <div
                        key={t.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hairline px-4 py-2.5 text-body-sm"
                      >
                        <div>
                          <span className="font-medium text-ink">
                            Turno #{t.id} · {t.fecha} ({servMap.get(t.servicioId)?.nombre ?? 'Consulta'})
                          </span>
                          <span className="text-caption ml-2 text-warning-ink font-mono-tabular">
                            Falta: {formatArs(t.saldoPendiente)}
                          </span>
                        </div>
                        <Button
                          variant="primary"
                          size="sm"
                          leftIcon={<Banknote className="h-3.5 w-3.5" />}
                          onClick={() => openPagoTurno(cta, t)}
                        >
                          Pagar saldo
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Catálogo para adquirir nuevos packs */}
      <Card
        title="Adquirir packs de sesiones con precio especial"
        subtitle="Elegí un paquete promocional de sesiones y aboná en cuotas flexibles."
      >
        {packsDisponibles.length === 0 ? (
          <p className="text-body-sm text-muted">No hay packs promocionales activos en este momento.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {packsDisponibles.map((of) => {
              const listaTotal = of.precioListaUnitario * of.cantidadSesiones;
              const ahorro = Math.max(0, listaTotal - of.precioTotal);
              return (
                <div
                  key={of.id}
                  className="flex flex-col justify-between rounded-lg border border-hairline bg-canvas p-4 space-y-3"
                >
                  <div className="space-y-1.5">
                    <div className="font-semibold text-ink">{of.nombre}</div>
                    <div className="text-caption text-muted">
                      {of.profesionalNombreCompleto} · {of.servicioNombre}
                    </div>
                    {of.descripcion && <p className="text-body-sm text-body">{of.descripcion}</p>}
                    <div className="pt-1">
                      <span className="font-mono-tabular text-title-md text-ink">
                        {formatArs(of.precioTotal)}
                      </span>
                      <span className="text-caption ml-2 text-muted">
                        ({of.cantidadSesiones} sesiones · hasta {of.cantidadCuotasDefault} cuotas)
                      </span>
                    </div>
                    {ahorro > 0 && (
                      <div className="text-caption font-medium text-success-ink">
                        Ahorrás {formatArs(ahorro)} sobre el valor de lista
                      </div>
                    )}
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    fullWidth
                    leftIcon={<ShoppingBag className="h-3.5 w-3.5" />}
                    onClick={() => openAdquirirModal(of)}
                  >
                    Adquirir pack
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Modal Adquirir Pack */}
      <Modal
        open={Boolean(ofertaSeleccionada)}
        onClose={() => setOfertaSeleccionada(null)}
        title={`Adquirir ${ofertaSeleccionada?.nombre ?? ''}`}
        description={
          ofertaSeleccionada
            ? `${ofertaSeleccionada.profesionalNombreCompleto} · ${ofertaSeleccionada.cantidadSesiones} sesiones`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setOfertaSeleccionada(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              loading={adquiriendo}
              onClick={(e) => void handleAdquirirPack(e as unknown as FormEvent)}
            >
              Confirmar adquisición
            </Button>
          </>
        }
      >
        {ofertaSeleccionada && (
          <form onSubmit={(e) => void handleAdquirirPack(e)} className="space-y-4">
            <div className="flex justify-between rounded-md bg-surface-soft px-4 py-3 text-body-sm">
              <span className="text-muted">Precio total del pack</span>
              <span className="font-mono-tabular font-semibold text-ink">
                {formatArs(ofertaSeleccionada.precioTotal)}
              </span>
            </div>
            <Input
              label={`Cantidad de cuotas (1 a ${ofertaSeleccionada.cantidadSesiones})`}
              type="number"
              min="1"
              max={ofertaSeleccionada.cantidadSesiones}
              mono
              required
              value={cuotasElegidas}
              onChange={(e) => setCuotasElegidas(e.target.value)}
              helperText={`Cada cuota será de ${formatArs(
                ofertaSeleccionada.precioTotal / Math.max(1, Number(cuotasElegidas) || 1),
              )}.`}
            />
          </form>
        )}
      </Modal>

      {/* Modal Pagar / Adelantar Cuota o Turno */}
      <Modal
        open={Boolean(pagoTarget)}
        onClose={() => setPagoTarget(null)}
        title={
          pagoTarget?.kind === 'PACK'
            ? `Pagar pack · ${pagoTarget.pack?.nombrePack}`
            : `Pagar turno #${pagoTarget?.turno?.id ?? ''}`
        }
        description={
          pagoTarget
            ? `Profesional: ${pagoTarget.cuenta.profesionalNombreCompleto} · Pendiente: ${formatArs(saldoObjetivo)}`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setPagoTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              loading={pagando}
              disabled={montoNum <= 0}
              onClick={(e) => void handleConfirmPago(e as unknown as FormEvent)}
            >
              Confirmar pago
            </Button>
          </>
        }
      >
        {pagoTarget && (
          <form onSubmit={(e) => void handleConfirmPago(e)} className="space-y-4">
            <Select
              label="Medio de pago"
              value={medioPago}
              onChange={(e) => setMedioPago(e.target.value)}
              options={[
                { value: 'EFECTIVO', label: 'Efectivo' },
                { value: 'TRANSFERENCIA', label: 'Transferencia Bancaria' },
                { value: 'MERCADOPAGO_QR', label: 'Mercado Pago / QR' },
                { value: 'TARJETA_DEBITO', label: 'Tarjeta de Débito' },
                ...(pagoTarget.cuenta.saldoFavor > 0
                  ? [
                      {
                        value: 'SALDO_FAVOR',
                        label: `Usar saldo a favor (${formatArs(pagoTarget.cuenta.saldoFavor)} disponible)`,
                      },
                    ]
                  : []),
              ]}
            />

            {pagoTarget.kind === 'PACK' && pagoTarget.pack && (
              <Select
                label="Cuota a abonar"
                value={cuotaNumero}
                onChange={(e) => setCuotaNumero(e.target.value)}
                options={[
                  { value: '', label: `En orden (${pagoTarget.pack.resumenCuotaActual})` },
                  ...pagoTarget.pack.cuotas
                    .filter((q) => q.saldoPendiente > 0)
                    .map((q) => ({
                      value: String(q.numeroCuota),
                      label: `Cuota ${q.numeroCuota} · faltan ${formatArs(q.saldoPendiente)}`,
                    })),
                ]}
              />
            )}

            <Input
              label="Monto ($)"
              type="number"
              step="0.01"
              min="0.01"
              mono
              required
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              helperText="Podés abonar una parte, adelantar cuotas o abonar de más para dejar saldo a favor."
            />

            {excedenteFavor > 0 && (
              <AlertBanner variant="info" title="Saldo a favor">
                Al abonar de más, el excedente de <strong>{formatArs(excedenteFavor)}</strong> quedará a tu
                favor para próximas atenciones con {pagoTarget.cuenta.profesionalNombreCompleto}.
              </AlertBanner>
            )}

            <Input
              label="Número de comprobante"
              mono
              placeholder={
                medioPago === 'EFECTIVO' || medioPago === 'SALDO_FAVOR'
                  ? 'Opcional (se autogenera)'
                  : 'Ej. MP-2026-001'
              }
              value={comprobante}
              onChange={(e) => setComprobante(e.target.value)}
            />
          </form>
        )}
      </Modal>
    </div>
  );
}
