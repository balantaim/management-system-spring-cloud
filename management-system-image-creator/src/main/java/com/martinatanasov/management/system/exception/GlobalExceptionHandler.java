package com.martinatanasov.management.system.exception;

import com.martinatanasov.management.system.image.UnsupportedImageFormatException;
import com.martinatanasov.management.system.image.UnsupportedImageTypeException;
import com.martinatanasov.management.system.limiter.UserLimitExceeded;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDateTime;
import java.util.stream.Collectors;

@Slf4j
@RestControllerAdvice
class GlobalExceptionHandler {

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ErrorResponse> handleMaxUploadSizeExceeded(MaxUploadSizeExceededException exception, HttpServletRequest request) {
        log.warn("Upload rejected on {}: {}", request.getRequestURI(), exception.getMessage());

        return respond(HttpStatus.CONTENT_TOO_LARGE,
                "File size exceeds the maximum allowed limit.",
                request);
    }

    @ExceptionHandler(UserLimitExceeded.class)
    public ResponseEntity<ErrorResponse> handleQuotaExceeded(UserLimitExceeded exception, HttpServletRequest request) {
        log.warn("Rate limit exceeded for {}: {}", request.getRequestURI(), exception.getMessage());

        return respond(HttpStatus.TOO_MANY_REQUESTS,
                exception.getMessage(),
                request);
    }

    @ExceptionHandler(UnsupportedImageFormatException.class)
    public ResponseEntity<ErrorResponse> handleUnsupportedImageFormat(UnsupportedImageFormatException exception, HttpServletRequest request) {
        log.warn("Unsupported image format on {}: {}", request.getRequestURI(), exception.getMessage());

        return respond(HttpStatus.UNPROCESSABLE_CONTENT,
                exception.getMessage(),
                request);
    }

    @ExceptionHandler(UnsupportedImageTypeException.class)
    public ResponseEntity<ErrorResponse> handleUnsupportedImageType(UnsupportedImageTypeException exception, HttpServletRequest request) {
        return respond(HttpStatus.BAD_REQUEST,
                exception.getMessage(),
                request);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleInvalidRequestBody(MethodArgumentNotValidException exception, HttpServletRequest request) {
        String message = exception.getBindingResult().getFieldErrors().stream()
                .map(error -> error.getField() + ": " + error.getDefaultMessage())
                .collect(Collectors.joining("; "));

        log.warn("Invalid request body on {}: {}", request.getRequestURI(), message);

        return respond(HttpStatus.BAD_REQUEST,
                message,
                request);
    }

    @ExceptionHandler({MissingServletRequestParameterException.class, MissingServletRequestPartException.class})
    public ResponseEntity<ErrorResponse> handleMissingRequestPart(Exception exception, HttpServletRequest request) {
        return respond(HttpStatus.BAD_REQUEST,
                exception.getMessage(),
                request);
    }

    @ExceptionHandler(MissingRequestHeaderException.class)
    public ResponseEntity<ErrorResponse> handleMissingRequestHeader(MissingRequestHeaderException exception, HttpServletRequest request) {
        return respond(HttpStatus.BAD_REQUEST,
                exception.getMessage(),
                request);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponse> handleTypeMismatch(MethodArgumentTypeMismatchException exception, HttpServletRequest request) {
        String message = "Invalid value for '" + exception.getName() + "'";

        return respond(HttpStatus.BAD_REQUEST,
                message,
                request);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ErrorResponse> handleIllegalArgument(IllegalArgumentException exception, HttpServletRequest request) {
        return respond(HttpStatus.BAD_REQUEST,
                exception.getMessage(),
                request);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorResponse> handleMethodNotSupported(HttpRequestMethodNotSupportedException exception, HttpServletRequest request) {
        return respond(HttpStatus.METHOD_NOT_ALLOWED,
                exception.getMessage(),
                request);
    }

    @ExceptionHandler(UncheckedIOException.class)
    public ResponseEntity<ErrorResponse> handleUncheckedIo(UncheckedIOException exception, HttpServletRequest request) {
        log.error("Storage I/O failure on {}", request.getRequestURI(), exception);

        return respond(HttpStatus.INTERNAL_SERVER_ERROR,
                exception.getMessage(),
                request);
    }

    @ExceptionHandler(IOException.class)
    public ResponseEntity<ErrorResponse> handleIo(IOException exception, HttpServletRequest request) {
        log.error("I/O failure on {}", request.getRequestURI(), exception);

        return respond(HttpStatus.INTERNAL_SERVER_ERROR,
                exception.getMessage(),
                request);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorResponse> handleNoResourceFound(NoResourceFoundException exception,
            HttpServletRequest request) {
        return respond(HttpStatus.NOT_FOUND,
                exception.getMessage(),
                request);
    }

    /**
     * Catch-all default. Anything without a dedicated mapping ends up here, keeping the
     * status the exception already carries when it has one, and 500 otherwise.
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleUnexpected(Exception exception, HttpServletRequest request) {
        HttpStatus status = resolveStatus(exception);
        if (status.is5xxServerError()) {
            log.error("Unexpected error on {}", request.getRequestURI(), exception);
        } else {
            log.warn("{} on {}: {}", status, request.getRequestURI(), exception.getMessage());
        }

        return respond(status, exception.getMessage(), request);
    }

    /**
     * Uses the status the exception already carries when it has one (every Spring
     * web exception implements ErrorResponse) instead of flattening everything to 500.
     */
    private HttpStatus resolveStatus(Exception exception) {
        if (exception instanceof org.springframework.web.ErrorResponse errorResponseException) {
            HttpStatus resolved = HttpStatus.valueOf(errorResponseException.getStatusCode().value());
            return resolved.is5xxServerError() ? HttpStatus.INTERNAL_SERVER_ERROR : resolved;
        }

        return HttpStatus.INTERNAL_SERVER_ERROR;
    }

    private ResponseEntity<ErrorResponse> respond(HttpStatus status, String message, HttpServletRequest request) {
        return ResponseEntity.status(status)
                .body(new ErrorResponse(
                        status.value(),
                        status.getReasonPhrase(),
                        message,
                        request.getRequestURI(),
                        LocalDateTime.now()));
    }

}