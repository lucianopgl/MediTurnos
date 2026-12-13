package utn.frc.backend.mediturnos.reservas.service;

import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.keycloak.KeycloakAdminClient;
import utn.frc.backend.mediturnos.common.keycloak.KeycloakUserRegistrationDTO;
import utn.frc.backend.mediturnos.reservas.client.CatalogoClient;
import utn.frc.backend.mediturnos.reservas.dto.ContactoProfesionalDTO;
import utn.frc.backend.mediturnos.reservas.dto.PacientePerfilUpdateRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.PacienteRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.PacienteResponseDTO;
import utn.frc.backend.mediturnos.reservas.dto.RegistroPacienteRequestDTO;
import utn.frc.backend.mediturnos.reservas.entity.Paciente;
import utn.frc.backend.mediturnos.reservas.repository.PacienteRepository;
import utn.frc.backend.mediturnos.reservas.repository.TurnoRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class PacienteService {

    private final PacienteRepository pacienteRepository;
    private final KeycloakAdminClient keycloakAdminClient;
    private final TurnoRepository turnoRepository;
    private final CatalogoClient catalogoClient;

    @Transactional
    public PacienteResponseDTO registrarCuentaPaciente(RegistroPacienteRequestDTO request) {
        String usernameNorm = request.getUsername().trim();
        String dniNorm = request.getDni().trim();
        String emailNorm = request.getEmail().trim().toLowerCase();
        String nombreNorm = request.getNombre().trim();
        String apellidoNorm = request.getApellido().trim();
        String telefonoNorm = request.getTelefonoWhatsapp().trim();
        String direccionNorm = normalizarDireccion(request.getDireccion());

        validarUnicidadDniYEmail(dniNorm, emailNorm);

        String keycloakSub = keycloakAdminClient.crearUsuarioConRol(KeycloakUserRegistrationDTO.builder()
                .username(usernameNorm)
                .email(emailNorm)
                .firstName(nombreNorm)
                .lastName(apellidoNorm)
                .password(request.getPassword())
                .roleName("ROL_PACIENTE")
                .build());

        Paciente paciente = construirPaciente(keycloakSub, dniNorm, nombreNorm, apellidoNorm, emailNorm, telefonoNorm, direccionNorm);
        try {
            Paciente guardado = pacienteRepository.saveAndFlush(paciente);
            return mapToDTO(guardado);
        } catch (RuntimeException ex) {
            keycloakAdminClient.eliminarUsuario(keycloakSub);
            throw ex;
        }
    }

    @Transactional
    public PacienteResponseDTO registrarPaciente(PacienteRequestDTO request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean esAdmin = auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROL_ADMIN"));

        String keycloakSub = (esAdmin && request.getKeycloakSub() != null && !request.getKeycloakSub().isBlank())
                ? request.getKeycloakSub().trim()
                : obtenerSubjectAutenticado();

        String dniNorm = request.getDni().trim();
        String emailNorm = request.getEmail().trim().toLowerCase();

        if (pacienteRepository.existsByKeycloakSub(keycloakSub)) {
            throw new RecursoNoDisponibleException("Ya existe un perfil de paciente registrado para este usuario de Keycloak");
        }
        validarUnicidadDniYEmail(dniNorm, emailNorm);

        Paciente paciente = construirPaciente(
                keycloakSub,
                dniNorm,
                request.getNombre().trim(),
                request.getApellido().trim(),
                emailNorm,
                request.getTelefonoWhatsapp().trim(),
                normalizarDireccion(request.getDireccion())
        );

        Paciente guardado = pacienteRepository.save(paciente);
        return mapToDTO(guardado);
    }

    @Transactional
    public PacienteResponseDTO actualizarMiPerfil(PacientePerfilUpdateRequestDTO request) {
        Paciente paciente = obtenerEntidadAutenticada();
        paciente.setTelefonoWhatsapp(request.getTelefonoWhatsapp().trim());
        if (request.getDireccion() != null) {
            paciente.setDireccion(normalizarDireccion(request.getDireccion()));
        }
        Paciente guardado = pacienteRepository.save(paciente);
        return mapToDTO(guardado);
    }

    private void validarUnicidadDniYEmail(String dniNorm, String emailNorm) {
        if (pacienteRepository.existsByDni(dniNorm)) {
            throw new RecursoNoDisponibleException("El DNI ingresado ya se encuentra registrado en el sistema");
        }
        if (pacienteRepository.existsByEmail(emailNorm)) {
            throw new RecursoNoDisponibleException("El email ingresado ya se encuentra registrado en el sistema");
        }
    }

    private String normalizarDireccion(String raw) {
        return (raw != null && !raw.isBlank()) ? raw.trim() : null;
    }

    private Paciente construirPaciente(String keycloakSub, String dniNorm, String nombreNorm,
                                       String apellidoNorm, String emailNorm, String telefonoNorm,
                                       String direccionNorm) {
        return Paciente.builder()
                .keycloakSub(keycloakSub)
                .dni(dniNorm)
                .nombre(nombreNorm)
                .apellido(apellidoNorm)
                .email(emailNorm)
                .telefonoWhatsapp(telefonoNorm)
                .direccion(direccionNorm)
                .cantidadPenalizaciones(0)
                .activo(true)
                .build();
    }

    @Transactional(readOnly = true)
    public PacienteResponseDTO obtenerMiPerfil() {
        String keycloakSub = obtenerSubjectAutenticado();
        Paciente paciente = pacienteRepository.findByKeycloakSub(keycloakSub)
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró el perfil del paciente autenticado. Debe registrarse primero."));
        return mapToDTO(paciente);
    }

    @Transactional(readOnly = true)
    public PacienteResponseDTO obtenerPorId(Long id) {
        Paciente paciente = pacienteRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Paciente no encontrado con id: " + id));
        return mapToDTO(paciente);
    }

    @Transactional(readOnly = true)
    public PacienteResponseDTO obtenerPorDniExacto(String dni) {
        String dniNorm = dni != null ? dni.trim() : "";
        if (dniNorm.isBlank()) {
            throw new RecursoNoEncontradoException("Debe ingresar un DNI válido");
        }
        Paciente paciente = pacienteRepository.findByDni(dniNorm)
                .filter(p -> Boolean.TRUE.equals(p.getActivo()))
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró un paciente activo con DNI: " + dniNorm));
        return mapToDTO(paciente);
    }

    @Transactional(readOnly = true)
    public List<PacienteResponseDTO> listarPacientes(String q) {
        String filtro = (q != null && !q.isBlank()) ? q.trim().toLowerCase() : null;
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean esAdmin = auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROL_ADMIN"));
        boolean esProfesional = auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROL_PROFESIONAL"));

        List<Paciente> base;
        if (esProfesional && !esAdmin) {
            ContactoProfesionalDTO miPerfil = catalogoClient.obtenerMiPerfilProfesional();
            if (miPerfil == null || miPerfil.getId() == null) {
                throw new RecursoNoEncontradoException("No se encontró el perfil del profesional autenticado");
            }
            base = turnoRepository.buscarPacientesConTurnosPorProfesional(miPerfil.getId());
        } else {
            base = pacienteRepository.findAllByOrderByApellidoAscNombreAsc();
        }

        return base.stream()
                .filter(p -> Boolean.TRUE.equals(p.getActivo()))
                .filter(p -> filtro == null
                        || (p.getNombre() + " " + p.getApellido()).toLowerCase().contains(filtro)
                        || (p.getApellido() + " " + p.getNombre()).toLowerCase().contains(filtro)
                        || (p.getDni() != null && p.getDni().toLowerCase().contains(filtro))
                        || (p.getEmail() != null && p.getEmail().toLowerCase().contains(filtro)))
                .map(this::mapToDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public Paciente obtenerEntidadPorId(Long id) {
        Paciente paciente = pacienteRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Paciente no encontrado con id: " + id));
        if (Boolean.FALSE.equals(paciente.getActivo())) {
            throw new RecursoNoDisponibleException("El perfil del paciente con id " + id + " se encuentra inactivo");
        }
        return paciente;
    }

    @Transactional(readOnly = true)
    public Paciente obtenerEntidadAutenticada() {
        String keycloakSub = obtenerSubjectAutenticado();
        Paciente paciente = pacienteRepository.findByKeycloakSub(keycloakSub)
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró el perfil del paciente autenticado con sub: " + keycloakSub));
        if (Boolean.FALSE.equals(paciente.getActivo())) {
            throw new RecursoNoDisponibleException("El perfil del paciente autenticado se encuentra inactivo");
        }
        return paciente;
    }

    private String obtenerSubjectAutenticado() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof Jwt jwt) {
            return jwt.getSubject();
        }
        throw new RecursoNoEncontradoException("No se encontró contexto de autenticación JWT válido");
    }

    private PacienteResponseDTO mapToDTO(Paciente p) {
        return PacienteResponseDTO.builder()
                .id(p.getId())
                .keycloakSub(p.getKeycloakSub())
                .dni(p.getDni())
                .nombre(p.getNombre())
                .apellido(p.getApellido())
                .email(p.getEmail())
                .telefonoWhatsapp(p.getTelefonoWhatsapp())
                .direccion(p.getDireccion())
                .cantidadPenalizaciones(p.getCantidadPenalizaciones())
                .activo(p.getActivo())
                .fechaAlta(p.getFechaAlta())
                .build();
    }
}
