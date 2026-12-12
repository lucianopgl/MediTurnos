package utn.frc.backend.mediturnos.reservas.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import utn.frc.backend.mediturnos.reservas.dto.EstadoRecursoCatalogoRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.EstadoRecursoCatalogoResponseDTO;
import utn.frc.backend.mediturnos.reservas.dto.ImpactoRecursoTurnosDTO;
import utn.frc.backend.mediturnos.reservas.dto.TipoRecursoCatalogo;
import utn.frc.backend.mediturnos.reservas.service.RecursoCatalogoOrquestadorService;

@RestController
@RequestMapping("/api/reservas/recursos")
@RequiredArgsConstructor
public class RecursoCatalogoController {

    private final RecursoCatalogoOrquestadorService orquestadorService;

    @GetMapping("/{tipo}/{id}/impacto-turnos")
    public ResponseEntity<ImpactoRecursoTurnosDTO> consultarImpactoTurnos(
            @PathVariable String tipo,
            @PathVariable Long id) {
        return ResponseEntity.ok(orquestadorService.consultarImpacto(TipoRecursoCatalogo.fromPath(tipo), id));
    }

    @PatchMapping("/{tipo}/{id}/estado")
    public ResponseEntity<EstadoRecursoCatalogoResponseDTO> actualizarEstadoRecurso(
            @PathVariable String tipo,
            @PathVariable Long id,
            @Valid @RequestBody EstadoRecursoCatalogoRequestDTO request) {
        return ResponseEntity.ok(orquestadorService.actualizarEstadoRecurso(
                TipoRecursoCatalogo.fromPath(tipo), id, request));
    }

    @DeleteMapping("/{tipo}/{id}")
    public ResponseEntity<Void> eliminarRecursoSeguro(
            @PathVariable String tipo,
            @PathVariable Long id) {
        orquestadorService.eliminarRecursoSeguro(TipoRecursoCatalogo.fromPath(tipo), id);
        return ResponseEntity.noContent().build();
    }
}
