package utn.frc.backend.mediturnos.reservas.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import utn.frc.backend.mediturnos.reservas.dto.CuentaCorrienteClienteDTO;
import utn.frc.backend.mediturnos.reservas.dto.MiCuentaPacienteDTO;
import utn.frc.backend.mediturnos.reservas.dto.ResumenFinancieroProfesionalDTO;
import utn.frc.backend.mediturnos.reservas.service.CuentaCorrienteService;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/reservas")
@RequiredArgsConstructor
public class CuentaCorrienteController {

    private final CuentaCorrienteService cuentaCorrienteService;

    @GetMapping("/cuentas-corrientes")
    public ResponseEntity<List<CuentaCorrienteClienteDTO>> listarCuentasCorrientesProfesional(
            @RequestParam(required = false) Long profesionalId) {
        return ResponseEntity.ok(cuentaCorrienteService.listarCuentasCorrientesProfesional(profesionalId));
    }

    @GetMapping("/cuentas-corrientes/mi-cuenta")
    public ResponseEntity<MiCuentaPacienteDTO> obtenerMiCuentaPaciente() {
        return ResponseEntity.ok(cuentaCorrienteService.obtenerMiCuentaPaciente());
    }

    @GetMapping("/resumen-financiero")
    public ResponseEntity<ResumenFinancieroProfesionalDTO> obtenerResumenFinanciero(
            @RequestParam(required = false) Long profesionalId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        return ResponseEntity.ok(cuentaCorrienteService.obtenerResumenFinanciero(profesionalId, desde, hasta));
    }
}
