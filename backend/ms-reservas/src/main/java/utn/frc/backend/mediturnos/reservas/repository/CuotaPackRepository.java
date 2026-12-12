package utn.frc.backend.mediturnos.reservas.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import utn.frc.backend.mediturnos.reservas.entity.CuotaPack;

import java.util.List;

public interface CuotaPackRepository extends JpaRepository<CuotaPack, Long> {

    List<CuotaPack> findByPackPacienteIdOrderByNumeroCuotaAsc(Long packPacienteId);
}
