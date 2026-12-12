package utn.frc.backend.mediturnos.reservas.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import utn.frc.backend.mediturnos.reservas.entity.ImputacionPagoCuota;

import java.util.List;

public interface ImputacionPagoCuotaRepository extends JpaRepository<ImputacionPagoCuota, Long> {

    List<ImputacionPagoCuota> findByPagoId(Long pagoId);
}
