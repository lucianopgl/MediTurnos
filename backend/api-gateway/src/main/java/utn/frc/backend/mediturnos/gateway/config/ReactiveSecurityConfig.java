package utn.frc.backend.mediturnos.gateway.config;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.web.server.SecurityWebFilterChain;

/**
 * Configuración reactiva de seguridad perimetral para Spring Cloud Gateway (SEG-01 / ARQ-01).
 * Implementa el perímetro exterior de la Trusted Zone, validando tokens JWT contra Keycloak
 * y aplicando la matriz completa de roles (ROL_ADMIN, ROL_PROFESIONAL, ROL_PACIENTE)
 * comprometida en el cuestionario de la cátedra y la Sección 6 del README.md.
 */
@Configuration
@EnableWebFluxSecurity
@RequiredArgsConstructor
public class ReactiveSecurityConfig {

    private final KeycloakReactiveJwtConverter keycloakReactiveJwtConverter;
    private final ReactiveSecurityExceptionHandler reactiveSecurityExceptionHandler;

    @Bean
    public SecurityWebFilterChain securityWebFilterChain(ServerHttpSecurity http) {
        return http
                .csrf(ServerHttpSecurity.CsrfSpec::disable)
                .formLogin(ServerHttpSecurity.FormLoginSpec::disable)
                .httpBasic(ServerHttpSecurity.HttpBasicSpec::disable)
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(reactiveSecurityExceptionHandler)
                        .accessDeniedHandler(reactiveSecurityExceptionHandler)
                )
                .authorizeExchange(exchanges -> exchanges
                        // 1. Diagnóstico y Documentación Pública (Actuator y OpenAPI/Swagger)
                        .pathMatchers(
                                "/actuator/health",
                                "/actuator/info",
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/webjars/**",
                                "/api/catalogo/v3/api-docs/**",
                                "/api/reservas/v3/api-docs/**"
                        ).permitAll()
                        .pathMatchers(HttpMethod.POST, "/api/reservas/pacientes/registro").permitAll()

                        // 2. Matriz Catálogo (/api/catalogo/** - Sección 6.1 README)
                        .pathMatchers(HttpMethod.POST, "/api/catalogo/sedes").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/sedes").authenticated()
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/sedes/*").authenticated()
                        .pathMatchers(HttpMethod.PUT, "/api/catalogo/sedes/*").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.PATCH, "/api/catalogo/sedes/*/estado").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.DELETE, "/api/catalogo/sedes/*").hasAuthority("ROL_ADMIN")

                        .pathMatchers(HttpMethod.POST, "/api/catalogo/consultorios").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.PATCH, "/api/catalogo/consultorios/*/estado-operativo").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/consultorios").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/consultorios/*").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.PUT, "/api/catalogo/consultorios/*").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.DELETE, "/api/catalogo/consultorios/*").hasAuthority("ROL_ADMIN")

                        .pathMatchers(HttpMethod.POST, "/api/catalogo/equipamientos").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.PATCH, "/api/catalogo/equipamientos/*/estado-operativo").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/equipamientos").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/equipamientos/*").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.PUT, "/api/catalogo/equipamientos/*").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.DELETE, "/api/catalogo/equipamientos/*").hasAuthority("ROL_ADMIN")

                        .pathMatchers(HttpMethod.POST, "/api/catalogo/especialidades").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/especialidades").authenticated()
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/especialidades/*").authenticated()
                        .pathMatchers(HttpMethod.PUT, "/api/catalogo/especialidades/*").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.PATCH, "/api/catalogo/especialidades/*/estado").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.DELETE, "/api/catalogo/especialidades/*").hasAuthority("ROL_ADMIN")

                        .pathMatchers(HttpMethod.POST, "/api/catalogo/servicios").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/servicios").authenticated()
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/servicios/*").authenticated()
                        .pathMatchers(HttpMethod.PUT, "/api/catalogo/servicios/*").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.PATCH, "/api/catalogo/servicios/*/estado").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.DELETE, "/api/catalogo/servicios/*").hasAuthority("ROL_ADMIN")

                        .pathMatchers(HttpMethod.POST, "/api/catalogo/profesionales").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/profesionales/mi-perfil").hasAuthority("ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.PATCH, "/api/catalogo/profesionales/mi-perfil").hasAuthority("ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/profesionales").authenticated()
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/profesionales/*").authenticated()
                        .pathMatchers(HttpMethod.PUT, "/api/catalogo/profesionales/*/servicios").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.PUT, "/api/catalogo/profesionales/*/consultorios").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.PUT, "/api/catalogo/profesionales/*").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.PATCH, "/api/catalogo/profesionales/*/estado").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.DELETE, "/api/catalogo/profesionales/*").hasAuthority("ROL_ADMIN")

                        .pathMatchers(HttpMethod.POST, "/api/catalogo/profesionales/*/horarios").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/profesionales/*/horarios").authenticated()
                        .pathMatchers(HttpMethod.PUT, "/api/catalogo/profesionales/*/horarios/*").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.PATCH, "/api/catalogo/profesionales/*/horarios/*/estado").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.DELETE, "/api/catalogo/profesionales/*/horarios/*").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")

                        .pathMatchers(HttpMethod.POST, "/api/catalogo/profesionales/*/bloqueos").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.PUT, "/api/catalogo/profesionales/*/bloqueos/*").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.DELETE, "/api/catalogo/profesionales/*/bloqueos/*").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/compatibilidad").authenticated()

                        // Ofertas de Packs de Sesiones
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/packs").authenticated()
                        .pathMatchers(HttpMethod.GET, "/api/catalogo/packs/*").authenticated()
                        .pathMatchers(HttpMethod.POST, "/api/catalogo/packs").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.PUT, "/api/catalogo/packs/*").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.PATCH, "/api/catalogo/packs/*/estado").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.DELETE, "/api/catalogo/packs/*").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")

                        // 3. Matriz Reservas (/api/reservas/** - Sección 6.2 README + Packs/Descuentos/Saldos)
                        .pathMatchers(HttpMethod.POST, "/api/reservas/pacientes").hasAnyAuthority("ROL_PACIENTE", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/reservas/pacientes/mi-perfil").hasAuthority("ROL_PACIENTE")
                        .pathMatchers(HttpMethod.PATCH, "/api/reservas/pacientes/mi-perfil").hasAuthority("ROL_PACIENTE")
                        .pathMatchers(HttpMethod.GET, "/api/reservas/pacientes/dni/*").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.GET, "/api/reservas/pacientes").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.GET, "/api/reservas/pacientes/*").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.PUT, "/api/reservas/pacientes/*/categoria-profesional").hasAnyAuthority("ROL_ADMIN", "ROL_PROFESIONAL")
                        .pathMatchers(HttpMethod.GET, "/api/reservas/pacientes/*/tarifa").authenticated()

                        .pathMatchers(HttpMethod.POST, "/api/reservas/turnos").hasAnyAuthority("ROL_PACIENTE", "ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/reservas/turnos/*").hasAnyAuthority("ROL_PACIENTE", "ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/reservas/turnos").hasAnyAuthority("ROL_PACIENTE", "ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.POST, "/api/reservas/turnos/*/pagos").hasAnyAuthority("ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/reservas/turnos/*/pagos").hasAnyAuthority("ROL_PACIENTE", "ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.PATCH, "/api/reservas/turnos/*/cancelacion").hasAnyAuthority("ROL_PACIENTE", "ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.POST, "/api/reservas/turnos/cancelacion-bloque-profesional").hasAnyAuthority("ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.PUT, "/api/reservas/turnos/*/reprogramacion").hasAnyAuthority("ROL_PACIENTE", "ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.PATCH, "/api/reservas/turnos/*/cierre-atencion").hasAnyAuthority("ROL_PROFESIONAL", "ROL_ADMIN")

                        .pathMatchers(HttpMethod.GET, "/api/reservas/categorias-cliente").hasAnyAuthority("ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.POST, "/api/reservas/categorias-cliente").hasAnyAuthority("ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.PUT, "/api/reservas/categorias-cliente/*").hasAnyAuthority("ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.DELETE, "/api/reservas/categorias-cliente/*").hasAnyAuthority("ROL_PROFESIONAL", "ROL_ADMIN")

                        .pathMatchers(HttpMethod.GET, "/api/reservas/packs-paciente").hasAnyAuthority("ROL_PACIENTE", "ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/reservas/packs-paciente/*").hasAnyAuthority("ROL_PACIENTE", "ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.POST, "/api/reservas/packs-paciente").hasAnyAuthority("ROL_PACIENTE", "ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.POST, "/api/reservas/packs-paciente/*/pagos").hasAnyAuthority("ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.PATCH, "/api/reservas/packs-paciente/*/sesiones-devolucion").hasAnyAuthority("ROL_PROFESIONAL", "ROL_ADMIN")

                        .pathMatchers(HttpMethod.GET, "/api/reservas/cuentas-corrientes/mi-cuenta").hasAuthority("ROL_PACIENTE")
                        .pathMatchers(HttpMethod.GET, "/api/reservas/cuentas-corrientes").hasAnyAuthority("ROL_PROFESIONAL", "ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/reservas/resumen-financiero").hasAnyAuthority("ROL_PROFESIONAL", "ROL_ADMIN")

                        .pathMatchers(HttpMethod.GET, "/api/reservas/notificaciones").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.GET, "/api/reservas/recursos/*/*/impacto-turnos").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.PATCH, "/api/reservas/recursos/*/*/estado").hasAuthority("ROL_ADMIN")
                        .pathMatchers(HttpMethod.DELETE, "/api/reservas/recursos/*/*").hasAuthority("ROL_ADMIN")

                        // 4. Cualquier otra ruta no especificada requiere estar autenticada
                        .anyExchange().authenticated()
                )
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(keycloakReactiveJwtConverter))
                        .authenticationEntryPoint(reactiveSecurityExceptionHandler)
                        .accessDeniedHandler(reactiveSecurityExceptionHandler)
                )
                .build();
    }
}
