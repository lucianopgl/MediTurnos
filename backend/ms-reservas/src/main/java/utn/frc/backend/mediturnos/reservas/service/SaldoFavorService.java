package utn.frc.backend.mediturnos.reservas.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.reservas.entity.Paciente;
import utn.frc.backend.mediturnos.reservas.entity.SaldoFavorPacienteProfesional;
import utn.frc.backend.mediturnos.reservas.repository.SaldoFavorRepository;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Slf4j
@Service
@RequiredArgsConstructor
public class SaldoFavorService {

    private final SaldoFavorRepository saldoFavorRepository;

    @Transactional(readOnly = true)
    public BigDecimal obtenerSaldo(Long pacienteId, Long profesionalId) {
        return saldoFavorRepository.findByPacienteIdAndProfesionalId(pacienteId, profesionalId)
                .map(SaldoFavorPacienteProfesional::getSaldoFavor)
                .orElse(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
    }

    @Transactional
    public BigDecimal acreditar(Paciente paciente, Long profesionalId, BigDecimal monto) {
        if (monto == null || monto.compareTo(BigDecimal.ZERO) <= 0) {
            return obtenerSaldo(paciente.getId(), profesionalId);
        }
        SaldoFavorPacienteProfesional registro = saldoFavorRepository
                .findByPacienteIdAndProfesionalId(paciente.getId(), profesionalId)
                .orElseGet(() -> SaldoFavorPacienteProfesional.builder()
                        .paciente(paciente)
                        .profesionalId(profesionalId)
                        .saldoFavor(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                        .build());

        BigDecimal nuevoSaldo = registro.getSaldoFavor().add(monto).setScale(2, RoundingMode.HALF_UP);
        registro.setSaldoFavor(nuevoSaldo);
        saldoFavorRepository.save(registro);
        log.info("Saldo a favor acreditado: pacienteId={}, profesionalId={}, +${}, nuevoSaldo=${}",
                paciente.getId(), profesionalId, monto, nuevoSaldo);
        return nuevoSaldo;
    }

    @Transactional
    public BigDecimal consumir(Long pacienteId, Long profesionalId, BigDecimal monto) {
        if (monto == null || monto.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ReglaNegocioException("El monto a aplicar desde saldo a favor debe ser positivo",
                    HttpStatus.BAD_REQUEST, "SALDO_FAVOR_INVALIDO");
        }
        SaldoFavorPacienteProfesional registro = saldoFavorRepository
                .findByPacienteIdAndProfesionalId(pacienteId, profesionalId)
                .orElseThrow(() -> new ReglaNegocioException(
                        "El paciente no dispone de saldo a favor con este profesional",
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "SALDO_FAVOR_INSUFICIENTE"
                ));

        if (registro.getSaldoFavor().compareTo(monto) < 0) {
            throw new ReglaNegocioException(
                    String.format("Saldo a favor insuficiente con este profesional (disponible: $%s, solicitado: $%s)",
                            registro.getSaldoFavor(), monto),
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "SALDO_FAVOR_INSUFICIENTE"
            );
        }

        BigDecimal nuevoSaldo = registro.getSaldoFavor().subtract(monto).setScale(2, RoundingMode.HALF_UP);
        registro.setSaldoFavor(nuevoSaldo);
        saldoFavorRepository.save(registro);
        log.info("Saldo a favor consumido: pacienteId={}, profesionalId={}, -${}, nuevoSaldo=${}",
                pacienteId, profesionalId, monto, nuevoSaldo);
        return nuevoSaldo;
    }
}
