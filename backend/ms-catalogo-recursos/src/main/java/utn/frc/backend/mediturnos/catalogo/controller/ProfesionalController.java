package utn.frc.backend.mediturnos.catalogo.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import utn.frc.backend.mediturnos.catalogo.dto.*;
import utn.frc.backend.mediturnos.catalogo.service.ProfesionalService;
import utn.frc.backend.mediturnos.common.dto.BloqueoAgendaRequestDTO;
import utn.frc.backend.mediturnos.common.enums.ModalidadAtencion;

import java.util.List;

@RestController
@RequestMapping("/api/catalogo/profesionales")
@RequiredArgsConstructor
public class ProfesionalController {

    private final ProfesionalService profesionalService;

    @PostMapping
    public ResponseEntity<ProfesionalResponseDTO> registrarProfesional(@Valid @RequestBody ProfesionalRequestDTO request) {
        ProfesionalResponseDTO creado = profesionalService.registrarProfesional(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(creado);
    }

    @GetMapping
    public ResponseEntity<List<ProfesionalResponseDTO>> listarProfesionales(
            @RequestParam(required = false) Long especialidadId,
            @RequestParam(required = false) Long servicioId,
            @RequestParam(required = false) Long sedeId,
            @RequestParam(required = false) ModalidadAtencion modalidad,
            @RequestParam(required = false) Boolean activo) {
        return ResponseEntity.ok(profesionalService.listarProfesionales(especialidadId, servicioId, sedeId, modalidad, activo));
    }

    @GetMapping("/mi-perfil")
    public ResponseEntity<ProfesionalResponseDTO> obtenerMiPerfil() {
        return ResponseEntity.ok(profesionalService.obtenerMiPerfil());
    }

    @PatchMapping("/mi-perfil")
    public ResponseEntity<ProfesionalResponseDTO> actualizarMiPerfil(
            @Valid @RequestBody ProfesionalPerfilUpdateRequestDTO request) {
        return ResponseEntity.ok(profesionalService.actualizarMiPerfil(request));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ProfesionalResponseDTO> obtenerPorId(@PathVariable Long id) {
        return ResponseEntity.ok(profesionalService.obtenerPorId(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ProfesionalResponseDTO> actualizarProfesional(
            @PathVariable Long id,
            @Valid @RequestBody ProfesionalEdicionRequestDTO request) {
        return ResponseEntity.ok(profesionalService.actualizarProfesional(id, request));
    }

    @PatchMapping("/{id}/estado")
    public ResponseEntity<ProfesionalResponseDTO> actualizarEstado(
            @PathVariable Long id,
            @Valid @RequestBody EstadoActivoRequestDTO request) {
        return ResponseEntity.ok(profesionalService.actualizarEstado(id, request.getActivo()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminarProfesional(@PathVariable Long id) {
        profesionalService.eliminarProfesional(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/servicios")
    public ResponseEntity<ProfesionalResponseDTO> actualizarServiciosHabilitados(
            @PathVariable Long id,
            @Valid @RequestBody ProfesionalServiciosRequestDTO request) {
        ProfesionalResponseDTO actualizado = profesionalService.actualizarServiciosHabilitados(id, request.getServiciosIds());
        return ResponseEntity.ok(actualizado);
    }

    @PutMapping("/{id}/consultorios")
    public ResponseEntity<ProfesionalResponseDTO> actualizarConsultoriosAsignados(
            @PathVariable Long id,
            @Valid @RequestBody ProfesionalConsultoriosRequestDTO request) {
        ProfesionalResponseDTO actualizado = profesionalService.actualizarConsultoriosAsignados(id, request.getConsultoriosIds());
        return ResponseEntity.ok(actualizado);
    }

    @PostMapping("/{id}/horarios")
    public ResponseEntity<HorarioProfesionalResponseDTO> registrarHorario(
            @PathVariable Long id,
            @Valid @RequestBody HorarioProfesionalRequestDTO request) {
        HorarioProfesionalResponseDTO horario = profesionalService.registrarHorario(id, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(horario);
    }

    @GetMapping("/{id}/horarios")
    public ResponseEntity<AgendaProfesionalResponseDTO> obtenerAgenda(@PathVariable Long id) {
        return ResponseEntity.ok(profesionalService.obtenerAgenda(id));
    }

    @PutMapping("/{id}/horarios/{horarioId}")
    public ResponseEntity<HorarioProfesionalResponseDTO> actualizarHorario(
            @PathVariable Long id,
            @PathVariable Long horarioId,
            @Valid @RequestBody HorarioProfesionalRequestDTO request) {
        return ResponseEntity.ok(profesionalService.actualizarHorario(id, horarioId, request));
    }

    @PatchMapping("/{id}/horarios/{horarioId}/estado")
    public ResponseEntity<HorarioProfesionalResponseDTO> actualizarEstadoHorario(
            @PathVariable Long id,
            @PathVariable Long horarioId,
            @Valid @RequestBody EstadoActivoRequestDTO request) {
        return ResponseEntity.ok(profesionalService.actualizarEstadoHorario(id, horarioId, request.getActivo()));
    }

    @DeleteMapping("/{id}/horarios/{horarioId}")
    public ResponseEntity<Void> eliminarHorario(
            @PathVariable Long id,
            @PathVariable Long horarioId) {
        profesionalService.eliminarHorario(id, horarioId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/bloqueos")
    public ResponseEntity<BloqueoAgendaResponseDTO> registrarBloqueo(
            @PathVariable Long id,
            @Valid @RequestBody BloqueoAgendaRequestDTO request) {
        BloqueoAgendaResponseDTO bloqueo = profesionalService.registrarBloqueo(id, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(bloqueo);
    }

    @PutMapping("/{id}/bloqueos/{bloqueoId}")
    public ResponseEntity<BloqueoAgendaResponseDTO> actualizarBloqueo(
            @PathVariable Long id,
            @PathVariable Long bloqueoId,
            @Valid @RequestBody BloqueoAgendaRequestDTO request) {
        return ResponseEntity.ok(profesionalService.actualizarBloqueo(id, bloqueoId, request));
    }

    @DeleteMapping("/{id}/bloqueos/{bloqueoId}")
    public ResponseEntity<Void> eliminarBloqueo(
            @PathVariable Long id,
            @PathVariable Long bloqueoId) {
        profesionalService.eliminarBloqueo(id, bloqueoId);
        return ResponseEntity.noContent().build();
    }
}
