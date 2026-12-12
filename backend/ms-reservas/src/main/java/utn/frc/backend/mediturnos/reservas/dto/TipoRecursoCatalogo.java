package utn.frc.backend.mediturnos.reservas.dto;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;

import java.util.Locale;

@Getter
@RequiredArgsConstructor
public enum TipoRecursoCatalogo {
    SEDE("sedes", false),
    CONSULTORIO("consultorios", true),
    EQUIPAMIENTO("equipamientos", true),
    ESPECIALIDAD("especialidades", false),
    SERVICIO("servicios", false),
    PROFESIONAL("profesionales", false);

    private final String segmentoPath;
    private final boolean usaEstadoOperativo;

    public static TipoRecursoCatalogo fromPath(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new ReglaNegocioException(
                    "Tipo de recurso de catálogo inválido: " + raw,
                    HttpStatus.BAD_REQUEST,
                    "TIPO_RECURSO_INVALIDO"
            );
        }

        String normalized = raw.trim().toUpperCase(Locale.ROOT);
        for (TipoRecursoCatalogo tipo : values()) {
            if (tipo.name().equals(normalized)
                    || tipo.segmentoPath.toUpperCase(Locale.ROOT).equals(normalized)) {
                return tipo;
            }
        }

        throw new ReglaNegocioException(
                "Tipo de recurso de catálogo inválido: " + raw,
                HttpStatus.BAD_REQUEST,
                "TIPO_RECURSO_INVALIDO"
        );
    }
}
