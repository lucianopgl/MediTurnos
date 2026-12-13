package utn.frc.backend.mediturnos.reservas.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import utn.frc.backend.mediturnos.reservas.dto.PacientePerfilUpdateRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.PacienteRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.PacienteResponseDTO;
import utn.frc.backend.mediturnos.reservas.dto.RegistroPacienteRequestDTO;
import utn.frc.backend.mediturnos.reservas.service.PacienteService;

@RestController
@RequestMapping("/api/reservas/pacientes")
@RequiredArgsConstructor
public class PacienteController {

    private final PacienteService pacienteService;

    @PostMapping("/registro")
    public ResponseEntity<PacienteResponseDTO> registrarCuentaPaciente(
            @Valid @RequestBody RegistroPacienteRequestDTO request) {
        PacienteResponseDTO creado = pacienteService.registrarCuentaPaciente(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(creado);
    }

    @PostMapping
    public ResponseEntity<PacienteResponseDTO> registrarPaciente(@Valid @RequestBody PacienteRequestDTO request) {
        PacienteResponseDTO creado = pacienteService.registrarPaciente(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(creado);
    }

    @GetMapping("/mi-perfil")
    public ResponseEntity<PacienteResponseDTO> obtenerMiPerfil() {
        return ResponseEntity.ok(pacienteService.obtenerMiPerfil());
    }

    @PatchMapping("/mi-perfil")
    public ResponseEntity<PacienteResponseDTO> actualizarMiPerfil(
            @Valid @RequestBody PacientePerfilUpdateRequestDTO request) {
        return ResponseEntity.ok(pacienteService.actualizarMiPerfil(request));
    }

    @GetMapping("/dni/{dni}")
    public ResponseEntity<PacienteResponseDTO> obtenerPorDniExacto(@PathVariable String dni) {
        return ResponseEntity.ok(pacienteService.obtenerPorDniExacto(dni));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PacienteResponseDTO> obtenerPorId(@PathVariable Long id) {
        return ResponseEntity.ok(pacienteService.obtenerPorId(id));
    }

    @GetMapping
    public ResponseEntity<java.util.List<PacienteResponseDTO>> listarPacientes(
            @RequestParam(required = false) String q) {
        return ResponseEntity.ok(pacienteService.listarPacientes(q));
    }
}
