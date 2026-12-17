package com.martinatanasov.management.system.exception;

import com.martinatanasov.management.system.image.UnsupportedImageFormatException;
import com.martinatanasov.management.system.image.UnsupportedImageTypeException;
import com.martinatanasov.management.system.limiter.UserLimitExceeded;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class GlobalExceptionHandlerTests {

    private final MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new ThrowingController())
            .setControllerAdvice(new GlobalExceptionHandler())
            .build();

    @Test
    void mapsUnsupportedImageFormatToUnprocessableEntity() throws Exception {
        mockMvc.perform(get("/throw/format"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.status").value(422))
                .andExpect(jsonPath("$.message").value("bad format"));
    }

    @Test
    void mapsUnsupportedImageTypeToBadRequest() throws Exception {
        mockMvc.perform(get("/throw/type"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void mapsUserLimitExceededToTooManyRequests() throws Exception {
        mockMvc.perform(get("/throw/limit"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.status").value(429));
    }

    @Test
    void mapsIllegalArgumentToBadRequest() throws Exception {
        mockMvc.perform(get("/throw/illegal"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void mapsUncheckedIoToInternalServerError() throws Exception {
        mockMvc.perform(get("/throw/io"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.status").value(500));
    }

    @Test
    void mapsUnknownResourceToNotFound() throws Exception {
        mockMvc.perform(get("/images/does-not-exist"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.path").value("/images/does-not-exist"));
    }

    @Test
    void mapsUnsupportedHttpMethodToMethodNotAllowed() throws Exception {
        mockMvc.perform(get("/throw/limit"))
                .andExpect(status().isTooManyRequests());
        mockMvc.perform(post("/throw/limit"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405));
    }

    @RestController
    static class ThrowingController {

        @GetMapping("/throw/format")
        String format() {
            throw new UnsupportedImageFormatException("bad format");
        }

        @GetMapping("/throw/type")
        String type() {
            throw new UnsupportedImageTypeException("bad type");
        }

        @GetMapping("/throw/limit")
        String limit() {
            throw new UserLimitExceeded("no tokens");
        }

        @GetMapping("/throw/illegal")
        String illegal() {
            throw new IllegalArgumentException("User id must not be empty");
        }

        @GetMapping("/throw/io")
        String io() {
            throw new java.io.UncheckedIOException("disk gone", new java.io.IOException("disk gone"));
        }

    }

}