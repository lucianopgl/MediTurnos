package utn.frc.backend.mediturnos.catalogo.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import utn.frc.backend.mediturnos.catalogo.dto.EstadoActivoRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.SedeRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.SedeResponseDTO;
import utn.frc.backend.mediturnos.catalogo.service.SedeService;

import java.util.List;

@RestController
@RequestMapping("/api/catalogo/sedes")
@RequiredArgsConstructor
public class SedeController {

    private final SedeService sedeService;

    @PostMapping
    public ResponseEntity<SedeResponseDTO> registrarSede(@Valid @RequestBody SedeRequestDTO request) {
        SedeResponseDTO creada = sedeService.registrarSede(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(creada);
    }

    @GetMapping
    public ResponseEntity<List<SedeResponseDTO>> listarSedes(@RequestParam(required = false) Boolean activa) {
        return ResponseEntity.ok(sedeService.listarSedes(activa));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SedeResponseDTO> obtenerPorId(@PathVariable Long id) {
        return ResponseEntity.ok(sedeService.obtenerPorId(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<SedeResponseDTO> actualizarSede(
            @PathVariable Long id,
            @Valid @RequestBody SedeRequestDTO request) {
        return ResponseEntity.ok(sedeService.actualizarSede(id, request));
    }

    @PatchMapping("/{id}/estado")
    public ResponseEntity<SedeResponseDTO> actualizarEstado(
            @PathVariable Long id,
            @Valid @RequestBody EstadoActivoRequestDTO request) {
        return ResponseEntity.ok(sedeService.actualizarEstado(id, request.getActivo()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminarSede(@PathVariable Long id) {
        sedeService.eliminarSede(id);
        return ResponseEntity.noContent().build();
    }
}
