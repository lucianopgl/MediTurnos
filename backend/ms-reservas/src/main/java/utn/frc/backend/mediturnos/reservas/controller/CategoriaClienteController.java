package utn.frc.backend.mediturnos.reservas.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import utn.frc.backend.mediturnos.reservas.dto.AsignarCategoriaPacienteRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.CategoriaClienteRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.CategoriaClienteResponseDTO;
import utn.frc.backend.mediturnos.reservas.dto.TarifaPacienteDTO;
import utn.frc.backend.mediturnos.reservas.service.CategoriaClienteService;

import java.util.List;

@RestController
@RequestMapping("/api/reservas")
@RequiredArgsConstructor
public class CategoriaClienteController {

    private final CategoriaClienteService categoriaClienteService;

    @GetMapping("/categorias-cliente")
    public ResponseEntity<List<CategoriaClienteResponseDTO>> listarCategorias(
            @RequestParam(required = false) Long profesionalId) {
        return ResponseEntity.ok(categoriaClienteService.listarCategoriasProfesional(profesionalId));
    }

    @PostMapping("/categorias-cliente")
    public ResponseEntity<CategoriaClienteResponseDTO> crearCategoria(
            @Valid @RequestBody CategoriaClienteRequestDTO request) {
        CategoriaClienteResponseDTO creada = categoriaClienteService.crearCategoria(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(creada);
    }

    @PutMapping("/categorias-cliente/{id}")
    public ResponseEntity<CategoriaClienteResponseDTO> actualizarCategoria(
            @PathVariable Long id,
            @Valid @RequestBody CategoriaClienteRequestDTO request) {
        return ResponseEntity.ok(categoriaClienteService.actualizarCategoria(id, request));
    }

    @DeleteMapping("/categorias-cliente/{id}")
    public ResponseEntity<Void> eliminarCategoria(@PathVariable Long id) {
        categoriaClienteService.eliminarCategoria(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/pacientes/{pacienteId}/categoria-profesional")
    public ResponseEntity<CategoriaClienteService.AsignacionCategoriaDTO> asignarCategoriaPaciente(
            @PathVariable Long pacienteId,
            @Valid @RequestBody AsignarCategoriaPacienteRequestDTO request) {
        return ResponseEntity.ok(categoriaClienteService.asignarCategoriaAPaciente(pacienteId, request));
    }

    @GetMapping("/pacientes/{pacienteId}/tarifa")
    public ResponseEntity<TarifaPacienteDTO> obtenerTarifaPaciente(
            @PathVariable Long pacienteId,
            @RequestParam Long profesionalId,
            @RequestParam Long servicioId) {
        return ResponseEntity.ok(categoriaClienteService.obtenerTarifaPreview(pacienteId, profesionalId, servicioId));
    }
}
