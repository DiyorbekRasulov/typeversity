package com.typeversity.backend.controller;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

// every error comes back as json with a detail field the page can show
@RestControllerAdvice
public class ErrorHandler extends ResponseEntityExceptionHandler {

    // says which rule was broken, spring only says invalid request content by default
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException e, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        e.getBindingResult().getFieldErrors().stream().findFirst()
                .ifPresent(error -> e.getBody().setDetail(error.getDefaultMessage()));
        return super.handleMethodArgumentNotValid(e, headers, status, request);
    }

    // two requests at the same moment can both pass the check for duplicates, the database still stops the second one
    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail duplicate(DataIntegrityViolationException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, "that was already saved, try again");
    }
}
