package utn.frc.backend.mediturnos.reservas.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import utn.frc.backend.mediturnos.common.enums.EstadoPackPaciente;
import utn.frc.backend.mediturnos.reservas.dto.*;
import utn.frc.backend.mediturnos.reservas.service.PackPacienteService;

import java.util.List;

@RestController
@RequestMapping("/api/reservas/packs-paciente")
@RequiredArgsConstructor
public class PackPacienteController {

    private final PackPacienteService packPacienteService;

    @GetMapping
    public ResponseEntity<List<PackPacienteResponseDTO>> listarPacks(
            @RequestParam(required = false) Long pacienteId,
            @RequestParam(required = false) Long profesionalId,
            @RequestParam(required = false) EstadoPackPaciente estado) {
        return ResponseEntity.ok(packPacienteService.listarPacks(pacienteId, profesionalId, estado));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PackPacienteResponseDTO> obtenerPorId(@PathVariable Long id) {
        return ResponseEntity.ok(packPacienteService.obtenerPorId(id));
    }

    @PostMapping
    public ResponseEntity<PackPacienteResponseDTO> otorgarOAdquirirPack(
            @Valid @RequestBody PackPacienteRequestDTO request) {
        PackPacienteResponseDTO creado = packPacienteService.otorgarOAdquirirPack(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(creado);
    }

    @PostMapping("/{id}/pagos")
    public ResponseEntity<PagoResponseDTO> registrarPagoPack(
            @PathVariable Long id,
            @Valid @RequestBody PagoPackRequestDTO request) {
        return ResponseEntity.ok(packPacienteService.registrarPagoPack(id, request));
    }

    @PatchMapping("/{id}/sesiones-devolucion")
    public ResponseEntity<PackPacienteResponseDTO> devolverSesionPack(
            @PathVariable Long id,
            @Valid @RequestBody DevolucionSesionPackRequestDTO request) {
        return ResponseEntity.ok(packPacienteService.devolverSesionPack(id, request));
    }
}
