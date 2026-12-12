package utn.frc.backend.mediturnos.reservas.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import utn.frc.backend.mediturnos.common.exception.ColisionHorariaException;
import utn.frc.backend.mediturnos.reservas.repository.TurnoRepository;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ValidadorColisionServiceTest {

    @Mock
    private TurnoRepository turnoRepository;

    @InjectMocks
    private ValidadorColisionService validadorColisionService;

    @Test
    @DisplayName("DOMICILIO: omite validación de colisión de consultorio cuando consultorioId es null")
    void noDebeConsultarColisionDeConsultorioSiEsDomicilio() {
        LocalDate fecha = LocalDate.of(2026, 11, 20);
        LocalTime inicio = LocalTime.of(9, 0);
        LocalTime fin = LocalTime.of(9, 30);

        when(turnoRepository.existeColisionProfesional(1L, fecha, inicio, fin, null)).thenReturn(false);
        when(turnoRepository.existeColisionPaciente(2L, fecha, inicio, fin, null)).thenReturn(false);

        assertDoesNotThrow(() -> validadorColisionService.validarNoColision(
                2L, 1L, null, List.of(), fecha, inicio, fin, null));

        verify(turnoRepository, never()).existeColisionConsultorio(any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("PRESENCIAL: valida colisión de consultorio compartido cuando consultorioId está presente")
    void debeValidarColisionDeConsultorioSiEsPresencial() {
        LocalDate fecha = LocalDate.of(2026, 11, 16);
        LocalTime inicio = LocalTime.of(9, 0);
        LocalTime fin = LocalTime.of(9, 30);

        when(turnoRepository.existeColisionProfesional(2L, fecha, inicio, fin, null)).thenReturn(false);
        when(turnoRepository.existeColisionConsultorio(1L, fecha, inicio, fin, null)).thenReturn(true);

        assertThrows(ColisionHorariaException.class, () -> validadorColisionService.validarNoColision(
                3L, 2L, 1L, List.of(), fecha, inicio, fin, null));
    }
}
