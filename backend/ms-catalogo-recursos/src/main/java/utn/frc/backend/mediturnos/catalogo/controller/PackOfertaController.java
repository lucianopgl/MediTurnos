package utn.frc.backend.mediturnos.catalogo.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import utn.frc.backend.mediturnos.catalogo.dto.EstadoActivoRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.PackOfertaRequestDTO;
import utn.frc.backend.mediturnos.catalogo.service.PackOfertaService;
import utn.frc.backend.mediturnos.common.dto.PackOfertaDTO;

import java.util.List;

@RestController
@RequestMapping("/api/catalogo/packs")
@RequiredArgsConstructor
public class PackOfertaController {

    private final PackOfertaService packOfertaService;

    @GetMapping
    public ResponseEntity<List<PackOfertaDTO>> listarPacks(
            @RequestParam(required = false) Long profesionalId,
            @RequestParam(required = false) Long servicioId,
            @RequestParam(required = false) Boolean activo) {
        return ResponseEntity.ok(packOfertaService.listar(profesionalId, servicioId, activo));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PackOfertaDTO> obtenerPorId(@PathVariable Long id) {
        return ResponseEntity.ok(packOfertaService.obtenerPorId(id));
    }

    @PostMapping
    public ResponseEntity<PackOfertaDTO> registrarPack(@Valid @RequestBody PackOfertaRequestDTO request) {
        PackOfertaDTO creado = packOfertaService.registrar(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(creado);
    }

    @PutMapping("/{id}")
    public ResponseEntity<PackOfertaDTO> actualizarPack(
            @PathVariable Long id,
            @Valid @RequestBody PackOfertaRequestDTO request) {
        return ResponseEntity.ok(packOfertaService.actualizar(id, request));
    }

    @PatchMapping("/{id}/estado")
    public ResponseEntity<PackOfertaDTO> actualizarEstado(
            @PathVariable Long id,
            @Valid @RequestBody EstadoActivoRequestDTO request) {
        return ResponseEntity.ok(packOfertaService.actualizarEstado(id, request.getActivo()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminarPack(@PathVariable Long id) {
        packOfertaService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
